"use client";

import dynamic from "next/dynamic";
import { useId, useState } from "react";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import s from "./ProcessVisual.module.css";

const Wireframe = dynamic(() => import("../canvasui/WireframeObject/WireframeObject"), { ssr: false });
const ICON = "/images/lionovart-icon.svg";
const OUTLINE = "/images/process/monogram-geometry.svg";
const GALLERY = "/images/services-gallery/";
const PATHS = ["M84 92H192V357H270L321 432H84Z","M192 92L330 299V151H428V432H320L192 241Z","M328 79L360 98L378 79L397 98L428 79V138H328Z"];

function Mark({ color = "#f5c451", outline = false }: { color?: string; outline?: boolean }) {
  return <>{PATHS.map(path => <path key={path} d={path} fill={outline ? "none" : color} stroke={outline ? color : "none"} strokeWidth={outline ? 3 : 0} strokeLinejoin="round" />)}</>;
}

function BlueprintRenderer() {
  const [ready, setReady] = useState(false);
  return <div className={s.renderer} data-ready={ready}>
    <Wireframe src={OUTLINE} lineColor="#fce4b5" nodeColor="#f5c451" lineWidth={1.15}
      hiddenLines={.16} topology={.12} nodes nodeSize={1.65} glow={.33} scan={.7}
      scanSpeed={.8} depth={.105} bevel={0} scale={2.75} fov={48} cameraDistance={4.5}
      floatIntensity={.18} rotationIntensity={.9} floatSpeed={1.1} orbit={false} zoom={false}
      autoRotate={false} yOffset={-.3} onLoad={() => setReady(true)} onError={() => setReady(false)}
      style={{width:"100%",height:"100%"}} />
  </div>;
}

export default function ProcessVisual({ index, active, inView }: { index: number; active: boolean; inView: boolean }) {
  const { running } = useDecorativeMotion(active && inView);
  const id = useId();
  return <div className={s.visual} data-index={index} data-active={active} data-motion={running} aria-hidden="true">
    <svg className={s.art} viewBox="0 0 420 252" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
      <defs>
        <pattern id={id+"grid"} width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" stroke="#f4cba3" strokeOpacity=".10" strokeWidth=".7"/></pattern>
        <linearGradient id={id+"gold"} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#ffe8b6"/><stop offset="1" stopColor="#b98439"/></linearGradient>
        <clipPath id={id+"web"}><rect x="34" y="46" width="247" height="157" rx="8"/></clipPath>
        <clipPath id={id+"phone"}><rect x="266" y="91" width="69" height="133" rx="11"/></clipPath>
      </defs>
      <rect x="1" y="1" width="418" height="250" rx="15" fill={index === 0 ? "#210b13" : "#1d0b10"}/>
      <rect x="1" y="1" width="418" height="250" rx="15" fill={"url(#"+id+"grid)"}/>
      <path d="M16 32V16H32M388 16H404V32M16 220V236H32M388 236H404V220" stroke="#e9b879" strokeOpacity=".65"/>
      <text x="22" y="28" fill="#e6bf91" fontSize="9" letterSpacing="2">LV / 0{index+1}</text>
      <text x="398" y="231" textAnchor="end" fill="#e6bf91" fontSize="8" letterSpacing="1.5">0{index+1} — 04</text>
      {index === 0 && <>
        <circle cx="210" cy="126" r="89" stroke="#dfae77" strokeOpacity=".27" strokeDasharray="3 5"/>
        <circle cx="210" cy="126" r="70" stroke="#dfae77" strokeOpacity=".13"/>
        <path d="M101 126H319M210 27V225M125 49L295 203M125 203L295 49" stroke="#dfae77" strokeOpacity=".23" strokeDasharray="3 5"/>
        <path d="M119 49V203M115 49H123M115 203H123M301 49V203M297 49H305M297 203H305" stroke="#dfae77" strokeOpacity=".6"/>
        <path d="M140 213H280M140 209V217M280 209V217" stroke="#dfae77" strokeOpacity=".6"/>
        <g transform="translate(134 50) scale(.297)" className={s.blueprintMark}><Mark outline /></g>
        <g className={s.scan}><path d="M104 0H316" stroke="#f5c451" strokeOpacity=".7"/><path d="M104 1H316" stroke="#f5c451" strokeOpacity=".15" strokeWidth="8"/></g>
        <circle cx="210" cy="37" r="2" fill="#f5c451"/><circle cx="210" cy="215" r="2" fill="#f5c451"/>
      </>}
      {index === 1 && <>
        <g className={s.guideBack}>
          <rect x="82" y="38" width="176" height="182" rx="5" fill="#ad2339" stroke="#f6c995" strokeOpacity=".4"/>
          <path d="M98 54H242M98 204H242" stroke="#fff4e5" strokeOpacity=".35"/>
          <g transform="translate(111 66) scale(.225)"><Mark color="#fff4e5"/></g>
          <text x="99" y="196" fill="#fff4e5" fontSize="10" letterSpacing="2">LIONOVART</text>
        </g>
        <g className={s.guideFront}>
          <rect x="190" y="48" width="174" height="174" rx="5" fill="#f6f0e6"/>
          <text x="204" y="69" fill="#421019" fontSize="9" letterSpacing="1.1">LIONOVART / 02</text>
          <path d="M204 78H350M204 150H350" stroke="#bcae9c" strokeWidth=".7"/>
          <g transform="translate(208 83) scale(.115)"><Mark color="#331018"/></g>
          <text x="285" y="135" fill="#331018" fontSize="48" fontFamily="Georgia, serif" fontStyle="italic">Aa</text>
          {["#f51b2c","#381019","#c7a86a","#141012"].map((c,i)=><rect key={c} x={204+i*37} y="160" width="32" height="28" rx="2" fill={c}/>)}
          <path d="M204 199H350M204 207H318" stroke="#bcae9c"/>
        </g>
      </>}
      {index === 2 && <>
        <g className={s.browser} clipPath={"url(#"+id+"web)"}>
          <rect x="34" y="46" width="247" height="157" rx="8" fill="#f6f0e6"/>
          <rect x="34" y="46" width="247" height="17" fill="#e6d9cd"/>
          {[44,51,58].map(x=><circle key={x} cx={x} cy="54" r="2" fill="#9e7d70"/>)}
          <image href={ICON} x="46" y="72" width="18" height="18"/>
          <text x="70" y="84" fontSize="9" fontWeight="bold" fill="#37101a" letterSpacing="1">LIONOVART</text>
          <image href={GALLERY+"web.webp"} x="44" y="98" width="225" height="92" preserveAspectRatio="xMidYMid slice"/>
          <rect x="44" y="98" width="225" height="92" fill="#18070c" opacity=".22"/>
          <text x="55" y="128" fill="#fff" fontSize="22" fontWeight="bold">ROAR.</text>
          <rect x="55" y="143" width="53" height="10" rx="5" fill="#f5c451"/>
        </g>
        <g className={s.contentTile}>
          <rect x="286" y="37" width="103" height="92" rx="5" fill="#b01b31" stroke="#f3c383" strokeOpacity=".5"/>
          <image href={GALLERY+"content.webp"} x="293" y="44" width="89" height="63" preserveAspectRatio="xMidYMid slice"/>
          <path d="M295 114H359M295 120H337" stroke="#ffe2bd" strokeOpacity=".75"/>
        </g>
        <g className={s.phone}>
          <rect x="263" y="88" width="75" height="139" rx="14" fill="#120a0c" stroke="#e2bb88" strokeWidth="1.5"/>
          <g clipPath={"url(#"+id+"phone)"}>
            <rect x="266" y="91" width="69" height="133" fill="#f6f0e6"/>
            <image href={ICON} x="273" y="103" width="13" height="13"/>
            <image href={GALLERY+"web.webp"} x="271" y="122" width="59" height="54" preserveAspectRatio="xMidYMid slice"/>
            <rect x="271" y="122" width="59" height="54" fill="#18070c" opacity=".2"/>
            <text x="275" y="145" fill="white" fontSize="11" fontWeight="bold">ROAR.</text>
            <path d="M273 187H324M273 193H316M273 199H306" stroke="#9e7d70"/>
            <rect x="273" y="207" width="36" height="7" rx="3" fill="#a51c31"/>
          </g>
        </g>
      </>}
      {index === 3 && <>
        <ellipse cx="210" cy="130" rx="140" ry="78" stroke="#e6b97b" strokeOpacity=".28" strokeDasharray="4 5"/>
        <path d="M102 83L210 126L325 72M210 126L326 181M210 126L104 184" stroke="#e6b97b" strokeOpacity=".57" strokeDasharray="3 4"/>
        <g className={s.launchLeft}>
          <rect x="35" y="48" width="124" height="73" rx="7" fill="#f6f0e6" stroke="#d8ae79"/>
          <image href={GALLERY+"brand.webp"} x="41" y="54" width="112" height="45" preserveAspectRatio="xMidYMid slice"/>
          <path d="M44 106H102M44 112H85" stroke="#9e7d70"/>
          <rect x="46" y="160" width="113" height="53" rx="5" fill="#f6f0e6"/>
          <g transform="translate(52 166) scale(.07)"><Mark color="#331018"/></g>
          <path d="M95 177H148M95 184H139M95 191H128" stroke="#bcae9c"/>
        </g>
        <g className={s.launchRight}>
          <rect x="267" y="39" width="116" height="78" rx="6" fill="#5f1726" stroke="#d8ae79" strokeOpacity=".65"/>
          <image href={GALLERY+"content.webp"} x="273" y="45" width="104" height="66" preserveAspectRatio="xMidYMid slice"/>
          <rect x="274" y="149" width="109" height="68" rx="6" fill="#3e1721" stroke="#d8ae79" strokeOpacity=".7"/>
          <path d="M287 202H370M287 162V202" stroke="#d8ae79" strokeOpacity=".3"/>
          <path d="M289 195L305 185L319 189L338 172L351 178L369 158" stroke="#f5c451" strokeWidth="2" strokeLinejoin="round"/>
          <path d="M359 158H369V168" stroke="#f5c451" strokeWidth="2"/>
        </g>
        <g className={s.launchMark}>
          <circle cx="210" cy="126" r="65" fill="#32101a" stroke={"url(#"+id+"gold)"} strokeWidth="1.4"/>
          <circle cx="210" cy="126" r="57" stroke="#d8ae79" strokeOpacity=".24"/>
          <g transform="translate(160 76) scale(.195)"><Mark color="#f5c451"/></g>
        </g>
      </>}
    </svg>
    {index===0 && running && <BlueprintRenderer/>}
  </div>;
}
