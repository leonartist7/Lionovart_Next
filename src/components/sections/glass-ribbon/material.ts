import ribbonShader from "./ribbon.wgsl";

// Shade one small transparent strip per page. The three crops share the image,
// and no GPU device or animation loop is needed once the material is baked.
let cached: Promise<string> | undefined;

export function ribbonMaterial() {
  cached ??= renderMaterial();
  return cached;
}

async function renderMaterial() {
  const { init, effect, frame, surface } = await import("vgpu");
  const gpu = await init({ label: "lionovart-glass-ribbon" });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1800;
    canvas.height = 96;
    const output = surface(gpu, canvas, { autoResize: false, alphaMode: "premultiplied" });
    const pass = effect(gpu, ribbonShader, { label: "polished-glass-bevel" });
    try {
      await pass.compile({ colors: [output.format], sampleCount: output.sampleCount });
      frame(gpu, command => command.pass(output, pass));
      return canvas.toDataURL("image/png");
    } finally {
      pass.dispose();
      canvas.getContext("webgpu")?.unconfigure();
    }
  } finally {
    gpu.dispose();
  }
}
