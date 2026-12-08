import * as THREE from "three";

/** A transparent glass pass with studio reflections and a refraction-only backdrop. */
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

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.0);
      outgoingLight += vec3(0.035, 0.016, 0.025) + rim * vec3(0.48, 0.29, 0.26);
      #include <opaque_fragment>
    `);
  };

  return {
    material,
    backdrop,
    resize() {
      const height = 24 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      backdrop.scale.set(height * camera.aspect, height, 1);
    },
    dispose() {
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
