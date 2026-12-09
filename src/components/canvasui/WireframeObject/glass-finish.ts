import * as THREE from "three";

// Adapted from Canvas UI's Chrome Object reflection model. The same studio
// bands and flowing normals light the gold as it spreads over the glass.
const FINISH_FRAGMENT = `
  uniform float uGlassFill;
  uniform float uGoldFill;
  uniform float uFinishTime;
  uniform vec2 uStudioAim;
  uniform vec3 uGoldTint;
  varying vec2 vFinishPosition;

  float risingFinish(float progress, float height, float softness) {
    float front = mix(-softness, 1.0 + softness, progress);
    return 1.0 - smoothstep(front - softness, front + softness, clamp(height, 0.0, 1.0));
  }

  float studioBand(float value, float center, float width, float feather) {
    return 1.0 - smoothstep(width, width + feather, abs(value - center));
  }

  vec3 polishedGold(vec3 normal, vec3 viewDir, float rim) {
    vec2 p = vFinishPosition;
    float phase = uFinishTime * .24;
    vec3 ripples = vec3(
      cos(p.y * 8.0 + p.x * 5.2 + phase) * .065,
      sin(p.x * 9.0 - p.y * 5.4 - phase * .8) * .10,
      0.0
    );
    vec3 reflecting = normalize(normal + ripples);
    vec3 ray = reflect(-viewDir, reflecting);
    float azimuth = atan(ray.x, ray.z) + uStudioAim.x;
    float elevation = asin(clamp(ray.y, -1.0, 1.0)) + uStudioAim.y;
    float feather = .13 + length(fwidth(ray)) * .55;
    float side = studioBand(azimuth, -.83, .12, feather)
      * studioBand(elevation, .22, .58, .25);
    float strip = studioBand(elevation, .28, .042, feather)
      * studioBand(azimuth, .08, .86, .32);
    float low = studioBand(elevation, -.43, .05, feather * 1.45);
    float ceiling = smoothstep(.5, .99, ray.y);
    vec3 studio = vec3(.30, .255, .20) + vec3(.29, .26, .21) * (elevation + 1.0)
      + vec3(1.0, .98, .92) * (side * 1.05 + strip * .94 + low * .52 + ceiling * 1.2);
    return studio * mix(uGoldTint, vec3(1.0, .92, .74), rim * .55);
  }
`;

const SURFACE_VERTEX = `
  uniform vec2 uFinishBounds;
  varying vec2 vFinishPosition;
  varying vec3 vSurfaceNormal;
  varying vec3 vSurfaceView;
  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vFinishPosition = vec2(position.x, position.y - uFinishBounds.x) / uFinishBounds.y;
    vSurfaceNormal = normalMatrix * normal;
    vSurfaceView = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const SURFACE_FRAGMENT = `
  ${FINISH_FRAGMENT}
  uniform sampler2D uStudio;
  varying vec3 vSurfaceNormal;
  varying vec3 vSurfaceView;

  void main() {
    vec3 n = normalize(vSurfaceNormal);
    vec3 viewDir = normalize(vSurfaceView);
    float rim = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 2.0);
    float height = vFinishPosition.y + vFinishPosition.x * .21 + sin(vFinishPosition.x * 9.5) * .05;
    float glass = risingFinish(uGlassFill, height, .29);
    if (glass <= .002) discard;
    float gold = risingFinish(uGoldFill, height, .28);

    // Refract the small studio gradient directly. This needs no framebuffer copy.
    vec3 ray = refract(-viewDir, n, 1.0 / 1.52);
    vec2 studioUv = vec2(.5 + vFinishPosition.x * .7, .68 - vFinishPosition.y * .57)
      + ray.xy * .43;
    vec3 throughGlass = texture2D(uStudio, studioUv).rgb;
    float lightBand = studioBand(studioUv.x - studioUv.y * .68, .18, .045, .12);
    vec3 rose = throughGlass * vec3(.80, .57, .66)
      + vec3(.39, .17, .13) * lightBand + rim * vec3(.49, .31, .29);
    vec3 goldColor = rose;
    if (uGoldFill > 0.0) goldColor = polishedGold(n, viewDir, rim);
    gl_FragColor = vec4(mix(rose, goldColor, gold), mix(.68 + .27 * rim, 1.0, gold) * glass);
  }
`;

/** Refractive glass and flowing gold share one pass and one surface. */
export function createGlassFinish() {
  const background = document.createElement("canvas");
  background.width = 64;
  background.height = 64;
  const paint = background.getContext("2d");
  if (paint) {
    const field = paint.createLinearGradient(0, 0, 64, 64);
    field.addColorStop(0, "#b6818b");
    field.addColorStop(.32, "#663048");
    field.addColorStop(.58, "#a25c70");
    field.addColorStop(.77, "#ffc5b4");
    field.addColorStop(1, "#55283b");
    paint.fillStyle = field;
    paint.fillRect(0, 0, 64, 64);
  }
  const studio = new THREE.CanvasTexture(background);
  studio.generateMipmaps = false;
  studio.minFilter = THREE.LinearFilter;
  const uniforms = {
    uFinishBounds: { value: new THREE.Vector2(0, 1) },
    uGlassFill: { value: 0 },
    uGoldFill: { value: 0 },
    uFinishTime: { value: 0 },
    uStudioAim: { value: new THREE.Vector2() },
    uGoldTint: { value: new THREE.Color("#e8c37a") },
    uStudio: { value: studio },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SURFACE_VERTEX,
    fragmentShader: SURFACE_FRAGMENT,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
  });

  const aimTarget = new THREE.Vector2();
  const pointer = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    aimTarget.set(.17 * (event.clientX / window.innerWidth * 2 - 1),
      .12 * (1 - event.clientY / window.innerHeight * 2));
  };
  const resetAim = () => aimTarget.set(0, 0);
  window.addEventListener("pointermove", pointer, { passive: true });
  window.addEventListener("blur", resetAim);

  return {
    material,
    setBounds(min: number, max: number) {
      uniforms.uFinishBounds.value.set(min, Math.max(max - min, 1e-4));
    },
    update(glass: number, gold: number, elapsed: number, delta: number) {
      uniforms.uGlassFill.value = glass;
      uniforms.uGoldFill.value = gold;
      uniforms.uFinishTime.value = elapsed;
      uniforms.uStudioAim.value.lerp(aimTarget, 1 - Math.exp(-delta * 3.5));
    },
    dispose() {
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("blur", resetAim);
      material.dispose();
      studio.dispose();
    },
  };
}
