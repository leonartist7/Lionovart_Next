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

/** Refractive glass and flowing gold share a surface, lighting and camera. */
export function createGlassFinish(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  scene: THREE.Scene,
  drawing: THREE.WebGLRenderTarget,
) {
  const lighting = document.createElement("canvas");
  lighting.width = 256;
  lighting.height = 128;
  const light = lighting.getContext("2d");
  if (light) {
    const ambient = light.createLinearGradient(0, 0, 0, lighting.height);
    ambient.addColorStop(0, "#eee3db");
    ambient.addColorStop(.31, "#8f655e");
    ambient.addColorStop(.65, "#31131f");
    ambient.addColorStop(1, "#120b13");
    light.fillStyle = ambient;
    light.fillRect(0, 0, 256, 128);
    light.fillStyle = "#fff4db";
    light.fillRect(25, 28, 12, 72);
    light.fillRect(124, 13, 69, 13);
    light.fillStyle = "#ffd2d4";
    light.fillRect(208, 43, 16, 54);
  }
  const environment = new THREE.CanvasTexture(lighting);
  environment.colorSpace = THREE.SRGBColorSpace;
  environment.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = environment;
  renderer.transmissionResolutionScale = .65;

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
  studio.colorSpace = THREE.SRGBColorSpace;
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
    map: studio, depthWrite: false, toneMapped: false,
  }));
  backdrop.position.z = -12;
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1;
  backdrop.onBeforeRender = (target) => {
    // Three's light pass may sample the card. The transparent canvas never shows it.
    const pass = target.getRenderTarget();
    backdrop.material.colorWrite = pass !== null && pass !== drawing;
  };
  backdrop.visible = false;
  camera.add(backdrop);

  const material = new THREE.MeshPhysicalMaterial({
    color: "#fff2f8",
    transmission: 1,
    thickness: 1.1,
    ior: 1.56,
    roughness: .12,
    dispersion: .5,
    clearcoat: .94,
    clearcoatRoughness: .06,
    attenuationColor: "#ffc4d8",
    attenuationDistance: 3.8,
    envMapIntensity: 2,
    transparent: true,
    depthWrite: false,
  });

  const finishBounds = { value: new THREE.Vector2(0, 1) };
  const glassFill = { value: 0 };
  const goldFill = { value: 0 };
  const time = { value: 0 };
  const aim = { value: new THREE.Vector2() };
  const aimTarget = new THREE.Vector2();

  const pointer = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    aimTarget.set(.17 * (event.clientX / window.innerWidth * 2 - 1),
      .12 * (1 - event.clientY / window.innerHeight * 2));
  };
  const resetAim = () => aimTarget.set(0, 0);
  window.addEventListener("pointermove", pointer, { passive: true });
  window.addEventListener("blur", resetAim);

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uFinishBounds: finishBounds, uGlassFill: glassFill, uGoldFill: goldFill,
      uFinishTime: time, uStudioAim: aim, uGoldTint: { value: new THREE.Color("#e8c37a") },
    });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `
      #include <common>
      uniform vec2 uFinishBounds;
      varying vec2 vFinishPosition;
    `).replace("#include <begin_vertex>", `
      #include <begin_vertex>
      vFinishPosition = vec2(position.x, position.y - uFinishBounds.x) / uFinishBounds.y;
    `);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `
      #include <common>
      ${FINISH_FRAGMENT}
    `).replace("#include <opaque_fragment>", `
      vec3 finishNormal = normalize(normal);
      vec3 finishView = normalize(vViewPosition);
      float rim = pow(1.0 - clamp(dot(finishNormal, finishView), 0.0, 1.0), 2.0);
      float height = vFinishPosition.y + vFinishPosition.x * .21
        + sin(vFinishPosition.x * 9.5) * .05;
      float glass = risingFinish(uGlassFill, height, .29);
      float gold = risingFinish(uGoldFill, height, .28);
      outgoingLight += vec3(.035, .016, .025) + rim * vec3(.59, .40, .37);
      if (uGoldFill > 0.0) {
        outgoingLight = mix(outgoingLight, polishedGold(finishNormal, finishView, rim), gold);
      }
      diffuseColor.a *= glass;
      #ifdef USE_TRANSMISSION
        material.transmissionAlpha = mix(material.transmissionAlpha, 1.0, gold);
      #endif
      #include <opaque_fragment>
    `);
  };

  return {
    material,
    backdrop,
    setBounds(min: number, max: number) {
      finishBounds.value.set(min, Math.max(max - min, 1e-4));
    },
    update(glass: number, gold: number, elapsed: number, delta: number) {
      glassFill.value = glass;
      goldFill.value = gold;
      time.value = elapsed;
      aim.value.lerp(aimTarget, 1 - Math.exp(-delta * 3.5));
    },
    resize() {
      const height = 24 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      backdrop.scale.set(height * camera.aspect, height, 1);
    },
    dispose() {
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("blur", resetAim);
      camera.remove(backdrop);
      scene.environment = null;
      backdrop.geometry.dispose();
      backdrop.material.dispose();
      material.dispose();
      studio.dispose();
      environment.dispose();
    },
  };
}
