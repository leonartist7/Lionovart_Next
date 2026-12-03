'use client';

import { useRef, useEffect, useState } from 'react';
import { Renderer, Program, Triangle, Mesh } from 'ogl';
import './LightRays.css';

const DEFAULT_COLOR = '#ffffff';
const noop = () => {};

const hexToRgb = hex => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : [1, 1, 1];
};

const getAnchorAndDir = (origin, w, h) => {
  const outside = 0.2;
  switch (origin) {
    case 'top-left':
      return { anchor: [0, -outside * h], dir: [0, 1] };
    case 'top-right':
      return { anchor: [w, -outside * h], dir: [0, 1] };
    case 'left':
      return { anchor: [-outside * w, 0.5 * h], dir: [1, 0] };
    case 'right':
      return { anchor: [(1 + outside) * w, 0.5 * h], dir: [-1, 0] };
    case 'bottom-left':
      return { anchor: [0, (1 + outside) * h], dir: [0, -1] };
    case 'bottom-center':
      return { anchor: [0.5 * w, (1 + outside) * h], dir: [0, -1] };
    case 'bottom-right':
      return { anchor: [w, (1 + outside) * h], dir: [0, -1] };
    default: // "top-center"
      return { anchor: [0.5 * w, -outside * h], dir: [0, 1] };
  }
};

const LightRays = ({
  raysOrigin = 'top-center',
  raysColor = DEFAULT_COLOR,
  raysSecondaryColor = raysColor,
  colorCycleDuration = 0,
  raysSpeed = 1,
  lightSpread = 1,
  rayLength = 2,
  intensity = 1,
  pulsating = false,
  fadeDistance = 1.0,
  saturation = 1.0,
  followMouse = true,
  mouseInfluence = 0.1,
  noiseAmount = 0.0,
  distortion = 0.0,
  lightMode = false,
  onUnavailable = noop,
  onFirstFrame = noop,
  holdFirstFrame = false,
  active = true,
  maxRenderPixels = Infinity,
  className = ''
}) => {
  const containerRef = useRef(null);
  const uniformsRef = useRef(null);
  const rendererRef = useRef(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5 });
  const smoothMouseRef = useRef({ x: 0.5, y: 0.5 });
  const animationIdRef = useRef(null);
  const holdRef = useRef(holdFirstFrame);
  const activeRef = useRef(false);
  const syncRef = useRef(null);
  const meshRef = useRef(null);
  const cleanupFunctionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);
  const observerRef = useRef(null);

  useEffect(() => {
    holdRef.current = holdFirstFrame;
    activeRef.current = active && isVisible;
    syncRef.current?.();
  }, [active, holdFirstFrame, isVisible]);

  useEffect(() => {
    if (!containerRef.current) return;

    observerRef.current = new IntersectionObserver(
      entries => {
        const entry = entries[0];
        setIsVisible(entry.isIntersecting);
        if (entry.isIntersecting) setHasEntered(true);
      },
      { threshold: 0.1 }
    );

    observerRef.current.observe(containerRef.current);

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!hasEntered || !containerRef.current) return;

    if (cleanupFunctionRef.current) {
      cleanupFunctionRef.current();
      cleanupFunctionRef.current = null;
    }

    const initializeWebGL = () => {
      if (!containerRef.current) return;

      // OGL assumes a context exists inside its constructor. Use the same
      // canvas for the capability check and rendering so only one is allocated.
      const canvas = document.createElement('canvas');
      const attributes = { alpha: true, premultipliedAlpha: false, antialias: false };
      const gl2 = canvas.getContext('webgl2', attributes);
      if (!gl2 && !canvas.getContext('webgl', attributes)) {
        onUnavailable();
        return;
      }
      const renderer = new Renderer({
        canvas,
        webgl: gl2 ? 2 : 1,
        dpr: Math.min(window.devicePixelRatio, 2),
        alpha: true
      });
      rendererRef.current = renderer;

      const gl = renderer.gl;
      gl.canvas.style.width = '100%';
      gl.canvas.style.height = '100%';

      while (containerRef.current.firstChild) {
        containerRef.current.removeChild(containerRef.current.firstChild);
      }
      containerRef.current.appendChild(gl.canvas);

      const vert = `
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

      const frag = `precision highp float;

uniform float iTime;
uniform vec2  iResolution;
uniform vec2  bufferToScene;

uniform vec2  rayPos;
uniform vec2  rayDir;
uniform vec3  raysColor;
uniform vec3  raysSecondaryColor;
uniform float colorCycleDuration;
uniform float raysSpeed;
uniform float lightSpread;
uniform float rayLength;
uniform float intensity;
uniform float pulsating;
uniform float fadeDistance;
uniform float saturation;
uniform vec2  mousePos;
uniform float mouseInfluence;
uniform float noiseAmount;
uniform float distortion;
uniform float lightMode;

varying vec2 vUv;

float noise(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
}

float rayStrength(vec2 raySource, vec2 rayRefDirection, vec2 coord,
                  float seedA, float seedB, float speed) {
  vec2 sourceToCoord = coord - raySource;
  vec2 dirNorm = normalize(sourceToCoord);
  float cosAngle = dot(dirNorm, rayRefDirection);

  float distortedAngle = cosAngle + distortion * sin(iTime * 2.0 + length(sourceToCoord) * 0.01) * 0.2;
  
  float spreadFactor = pow(max(distortedAngle, 0.0), 1.0 / max(lightSpread, 0.001));

  float distance = length(sourceToCoord);
  float maxDistance = iResolution.x * rayLength;
  float lengthFalloff = clamp((maxDistance - distance) / maxDistance, 0.0, 1.0);
  
  float fadeFalloff = clamp((iResolution.x * fadeDistance - distance) / (iResolution.x * fadeDistance), 0.5, 1.0);
  float pulse = pulsating > 0.5 ? (0.8 + 0.2 * sin(iTime * speed * 3.0)) : 1.0;

  float baseStrength = clamp(
    (0.45 + 0.15 * sin(distortedAngle * seedA + iTime * speed)) +
    (0.3 + 0.2 * cos(-distortedAngle * seedB + iTime * speed)),
    0.0, 1.0
  );

  return baseStrength * lengthFalloff * fadeFalloff * spreadFactor * pulse;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 coord = vec2(fragCoord.x, iResolution.y - fragCoord.y);
  
  vec2 finalRayDir = rayDir;
  if (mouseInfluence > 0.0) {
    vec2 mouseScreenPos = mousePos * iResolution.xy;
    vec2 mouseDirection = normalize(mouseScreenPos - rayPos);
    finalRayDir = normalize(mix(rayDir, mouseDirection, mouseInfluence));
  }

  vec4 rays1 = vec4(1.0) *
               rayStrength(rayPos, finalRayDir, coord, 36.2214, 21.11349,
                           1.5 * raysSpeed);
  vec4 rays2 = vec4(1.0) *
               rayStrength(rayPos, finalRayDir, coord, 22.3991, 18.0234,
                           1.1 * raysSpeed);

  fragColor = rays1 * 0.5 + rays2 * 0.4;

  if (noiseAmount > 0.0) {
    float n = noise(coord * 0.01 + iTime * 0.1);
    fragColor.rgb *= (1.0 - noiseAmount + noiseAmount * n);
  }

  float brightness = 1.0 - (coord.y / iResolution.y);
  if (colorCycleDuration > 0.0) {
    // Preserve the gold and red hues through the beam's falloff.
    fragColor.rgb *= 0.3 + brightness * 0.7;
  } else {
    fragColor.x *= 0.1 + brightness * 0.8;
    fragColor.y *= 0.3 + brightness * 0.6;
    fragColor.z *= 0.5 + brightness * 0.5;
  }

  if (saturation != 1.0) {
    float gray = dot(fragColor.rgb, vec3(0.299, 0.587, 0.114));
    fragColor.rgb = mix(vec3(gray), fragColor.rgb, saturation);
  }

  float cycleMix = colorCycleDuration > 0.0
    ? 0.5 - 0.5 * cos(iTime * 6.2831853 / colorCycleDuration)
    : 0.0;
  fragColor.rgb *= mix(raysColor, raysSecondaryColor, cycleMix);

  // Raise both radiance and coverage: color-only filters leave transparent
  // beams faint after compositing against the hero artwork.
  fragColor *= max(intensity, 0.0);
  fragColor.a = clamp(fragColor.a, 0.0, 1.0);

  if (lightMode > 0.5) {
    vec3 mapped = vec3(1.0) - exp(-max(fragColor.rgb, vec3(0.0)) * 1.35);
    float energy = clamp(max(mapped.r, max(mapped.g, mapped.b)), 0.0, 1.0);
    vec3 hue = mapped / max(energy, 0.0001);
    vec3 ink = mix(hue * 0.25, hue * 0.72, energy);
    fragColor = vec4(mix(vec3(1.0), ink, energy), 1.0);
  }
}

void main() {
  vec4 color;
  mainImage(color, gl_FragCoord.xy * bufferToScene);
  gl_FragColor  = color;
}`;

      const uniforms = {
        iTime: { value: 0 },
        iResolution: { value: [1, 1] },
        bufferToScene: { value: [1, 1] },

        rayPos: { value: [0, 0] },
        rayDir: { value: [0, 1] },

        raysColor: { value: hexToRgb(raysColor) },
        raysSecondaryColor: { value: hexToRgb(raysSecondaryColor) },
        colorCycleDuration: { value: Math.max(0, colorCycleDuration) },
        raysSpeed: { value: raysSpeed },
        lightSpread: { value: lightSpread },
        rayLength: { value: rayLength },
        intensity: { value: Math.max(0, intensity) },
        pulsating: { value: pulsating ? 1.0 : 0.0 },
        fadeDistance: { value: fadeDistance },
        saturation: { value: saturation },
        mousePos: { value: [0.5, 0.5] },
        mouseInfluence: { value: mouseInfluence },
        noiseAmount: { value: noiseAmount },
        distortion: { value: distortion },
        lightMode: { value: lightMode ? 1.0 : 0.0 }
      };
      uniformsRef.current = uniforms;

      const geometry = new Triangle(gl);
      const program = new Program(gl, {
        vertex: vert,
        fragment: frag,
        uniforms
      });
      const mesh = new Mesh(gl, { geometry, program });
      meshRef.current = mesh;

      const updatePlacement = () => {
        if (!containerRef.current || !renderer) return;

        const { clientWidth: wCSS, clientHeight: hCSS } = containerRef.current;
        if (!wCSS || !hCSS) return;
        const sceneDpr = Math.min(window.devicePixelRatio, 2);
        // Keep ray direction, distortion frequency and cursor coordinates in the
        // original scene space even when only the soft light gets upsampled.
        renderer.dpr = Math.min(sceneDpr, Math.sqrt(maxRenderPixels / (wCSS * hCSS)));
        renderer.setSize(wCSS, hCSS);
        const w = wCSS * sceneDpr;
        const h = hCSS * sceneDpr;
        uniforms.bufferToScene.value = [w / gl.drawingBufferWidth, h / gl.drawingBufferHeight];

        uniforms.iResolution.value = [w, h];

        const { anchor, dir } = getAnchorAndDir(raysOrigin, w, h);
        uniforms.rayPos.value = anchor;
        uniforms.rayDir.value = dir;
        wake();
      };

      let painted = false;
      let lastPaint;
      const loop = t => {
        animationIdRef.current = null;
        if (!activeRef.current || document.hidden || !rendererRef.current || !uniformsRef.current || !meshRef.current) {
          lastPaint = undefined;
          return;
        }

        uniforms.iTime.value += lastPaint === undefined ? 0 : Math.min(.05, (t - lastPaint) * .001);
        lastPaint = t;

        if (followMouse && mouseInfluence > 0.0) {
          const smoothing = 0.92;

          smoothMouseRef.current.x = smoothMouseRef.current.x * smoothing + mouseRef.current.x * (1 - smoothing);
          smoothMouseRef.current.y = smoothMouseRef.current.y * smoothing + mouseRef.current.y * (1 - smoothing);

          uniforms.mousePos.value = [smoothMouseRef.current.x, smoothMouseRef.current.y];
        }

        try {
          renderer.render({ scene: mesh });
          if (!painted) { painted = true; onFirstFrame(); }
          if (!holdRef.current) wake();
          else lastPaint = undefined;
        } catch {
          onUnavailable();
          return;
        }
      };
      function wake() {
        if (activeRef.current && !document.hidden && animationIdRef.current === null) {
          animationIdRef.current = requestAnimationFrame(loop);
        }
      }
      function sync() {
        if (!activeRef.current || document.hidden) {
          if (animationIdRef.current !== null) cancelAnimationFrame(animationIdRef.current);
          animationIdRef.current = null;
          lastPaint = undefined;
        } else if (!holdRef.current || !painted) wake();
      }
      syncRef.current = sync;

      canvas.addEventListener('webglcontextlost', onUnavailable);
      window.addEventListener('resize', updatePlacement);
      document.addEventListener('visibilitychange', sync);

      cleanupFunctionRef.current = () => {
        syncRef.current = null;
        if (animationIdRef.current !== null) {
          cancelAnimationFrame(animationIdRef.current);
          animationIdRef.current = null;
        }

        canvas.removeEventListener('webglcontextlost', onUnavailable);
        window.removeEventListener('resize', updatePlacement);
        document.removeEventListener('visibilitychange', sync);

        if (renderer) {
          try {
            const canvas = renderer.gl.canvas;
            const loseContextExt = renderer.gl.getExtension('WEBGL_lose_context');
            if (loseContextExt) {
              loseContextExt.loseContext();
            }

            if (canvas && canvas.parentNode) {
              canvas.parentNode.removeChild(canvas);
            }
          } catch (error) {
            console.warn('Error during WebGL cleanup:', error);
          }
        }

        rendererRef.current = null;
        uniformsRef.current = null;
        meshRef.current = null;
      };
      updatePlacement();
    };

    const startup = window.setTimeout(() => {
      try { initializeWebGL(); } catch { onUnavailable(); }
    }, 10);

    return () => {
      window.clearTimeout(startup);
      if (cleanupFunctionRef.current) {
        cleanupFunctionRef.current();
        cleanupFunctionRef.current = null;
      }
    };
  }, [
    hasEntered,
    maxRenderPixels,
    onUnavailable,
    onFirstFrame,
    raysOrigin,
    raysColor,
    raysSecondaryColor,
    colorCycleDuration,
    raysSpeed,
    lightSpread,
    rayLength,
    intensity,
    pulsating,
    fadeDistance,
    saturation,
    followMouse,
    mouseInfluence,
    noiseAmount,
    distortion,
    lightMode
  ]);

  useEffect(() => {
    if (!uniformsRef.current || !containerRef.current || !rendererRef.current) return;

    const u = uniformsRef.current;

    u.raysColor.value = hexToRgb(raysColor);
    u.raysSecondaryColor.value = hexToRgb(raysSecondaryColor);
    u.colorCycleDuration.value = Math.max(0, colorCycleDuration);
    u.raysSpeed.value = raysSpeed;
    u.lightSpread.value = lightSpread;
    u.rayLength.value = rayLength;
    u.intensity.value = Math.max(0, intensity);
    u.pulsating.value = pulsating ? 1.0 : 0.0;
    u.fadeDistance.value = fadeDistance;
    u.saturation.value = saturation;
    u.mouseInfluence.value = mouseInfluence;
    u.noiseAmount.value = noiseAmount;
    u.distortion.value = distortion;
    u.lightMode.value = lightMode ? 1.0 : 0.0;

    const { clientWidth: wCSS, clientHeight: hCSS } = containerRef.current;
    const sceneDpr = Math.min(window.devicePixelRatio, 2);
    const { anchor, dir } = getAnchorAndDir(raysOrigin, wCSS * sceneDpr, hCSS * sceneDpr);
    u.rayPos.value = anchor;
    u.rayDir.value = dir;
  }, [
    raysColor,
    raysSecondaryColor,
    colorCycleDuration,
    raysSpeed,
    lightSpread,
    raysOrigin,
    rayLength,
    intensity,
    pulsating,
    fadeDistance,
    saturation,
    mouseInfluence,
    noiseAmount,
    distortion,
    lightMode
  ]);

  useEffect(() => {
    const handleMouseMove = e => {
      if (!activeRef.current || document.hidden || !containerRef.current || !rendererRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      mouseRef.current = { x, y };
    };

    if (followMouse) {
      window.addEventListener('mousemove', handleMouseMove);
      return () => window.removeEventListener('mousemove', handleMouseMove);
    }
  }, [followMouse]);

  return <div ref={containerRef} className={`light-rays-container ${className}`.trim()} />;
};

export default LightRays;
