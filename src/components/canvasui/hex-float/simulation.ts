// Adapted from Canvas UI Hex Float. See ../LICENSE.md.
import { SIM_VERT, FRAG_SPLAT, FRAG_ADVECT, FRAG_CLEAR, FRAG_DIVERGENCE, FRAG_CURL, FRAG_VORTICITY, FRAG_PRESSURE, FRAG_GRADIENT } from "./shaders";
import type { GLProgram } from "./webgl";

const SIM_RES = 64;
const FLOW_RES = 128;
const SIM_DT = 1 / 30;
const PRESSURE_ITERATIONS = 4;
const PRESSURE_DECAY = 0.8;
const VELOCITY_DISSIPATION = 0.985;

interface Target {
  fbo: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}
interface DoubleTarget { read: Target; write: Target; swap: () => void }

export function createSimulation(
  gl: WebGL2RenderingContext,
  output: HTMLCanvasElement,
  createProgram: (vertex: string, fragment: string) => GLProgram,
  textures: WebGLTexture[],
  framebuffers: WebGLFramebuffer[],
) {
  const filtering = gl.getExtension("OES_texture_float_linear") ? gl.LINEAR : gl.NEAREST;
  const splatProgram = createProgram(SIM_VERT, FRAG_SPLAT);
  const advectProgram = createProgram(SIM_VERT, FRAG_ADVECT);
  const clearProgram = createProgram(SIM_VERT, FRAG_CLEAR);
  const divergenceProgram = createProgram(SIM_VERT, FRAG_DIVERGENCE);
  const curlProgram = createProgram(SIM_VERT, FRAG_CURL);
  const vorticityProgram = createProgram(SIM_VERT, FRAG_VORTICITY);
  const pressureProgram = createProgram(SIM_VERT, FRAG_PRESSURE);
  const gradientProgram = createProgram(SIM_VERT, FRAG_GRADIENT);

  function createTarget(
    size: number,
    internalFormat: number,
    format: number,
    filter: number,
  ): Target {
    const texture = gl.createTexture();
    if (!texture) throw new Error("Hex Float texture unavailable");
    textures.push(texture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      internalFormat,
      size,
      size,
      0,
      format,
      gl.HALF_FLOAT,
      null,
    );
    const fbo = gl.createFramebuffer();
    if (!fbo) throw new Error("Hex Float framebuffer unavailable");
    framebuffers.push(fbo);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error("Hex Float framebuffer incomplete");
    }
    gl.viewport(0, 0, size, size);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { fbo, texture, width: size, height: size };
  }

  function createDoubleTarget(
    size: number,
    internalFormat: number,
    format: number,
    filter: number,
  ): DoubleTarget {
    let read = createTarget(size, internalFormat, format, filter);
    let write = createTarget(size, internalFormat, format, filter);
    return {
      get read() {
        return read;
      },
      get write() {
        return write;
      },
      swap() {
        const t = read;
        read = write;
        write = t;
      },
    };
  }

  const velocity = createDoubleTarget(SIM_RES, gl.RG16F, gl.RG, filtering);
  const flow = createDoubleTarget(FLOW_RES, gl.R16F, gl.RED, filtering);
  const divergence = createTarget(SIM_RES, gl.R16F, gl.RED, gl.NEAREST);
  const curl = createTarget(SIM_RES, gl.R16F, gl.RED, gl.NEAREST);
  const pressure = createDoubleTarget(SIM_RES, gl.R16F, gl.RED, gl.NEAREST);
  const simTexel = 1 / SIM_RES;

  function blit(target: Target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.viewport(0, 0, target.width, target.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function bindSimTexture(texture: WebGLTexture, unit: number): number {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    return unit;
  }

  function applySplat(
    x: number,
    y: number,
    dx: number,
    dy: number,
    dye: number,
  ) {
    const height = Math.max(output.clientHeight, 1);
    const aspect = output.clientWidth / height;
    const shortSide = Math.min(output.clientWidth, height);
    const reach = Math.min(415, Math.max(240, shortSide * 0.46));
    const rUv = reach / height;
    const radius = rUv * rUv * 0.28;

    gl.useProgram(splatProgram.program);
    gl.uniform1f(splatProgram.uniforms.uAspect, aspect);
    gl.uniform2f(splatProgram.uniforms.uPoint, x, y);
    gl.uniform1f(splatProgram.uniforms.uRadius, radius);
    gl.uniform1i(
      splatProgram.uniforms.uTarget,
      bindSimTexture(velocity.read.texture, 0),
    );
    gl.uniform3f(splatProgram.uniforms.uColor, dx, dy, 0);
    blit(velocity.write);
    velocity.swap();

    gl.uniform1i(
      splatProgram.uniforms.uTarget,
      bindSimTexture(flow.read.texture, 0),
    );
    gl.uniform3f(splatProgram.uniforms.uColor, dye, 0, 0);
    blit(flow.write);
    flow.swap();
  }

  function stepSim(delta: number) {
    gl.disable(gl.BLEND);

    gl.useProgram(curlProgram.program);
    gl.uniform2f(curlProgram.uniforms.texelSize, simTexel, simTexel);
    gl.uniform1i(
      curlProgram.uniforms.uVelocity,
      bindSimTexture(velocity.read.texture, 0),
    );
    blit(curl);

    gl.useProgram(vorticityProgram.program);
    gl.uniform2f(vorticityProgram.uniforms.texelSize, simTexel, simTexel);
    gl.uniform1i(
      vorticityProgram.uniforms.uVelocity,
      bindSimTexture(velocity.read.texture, 0),
    );
    gl.uniform1i(
      vorticityProgram.uniforms.uCurl,
      bindSimTexture(curl.texture, 1),
    );
    gl.uniform1f(
      vorticityProgram.uniforms.uCurlStrength,
      0.62,
    );
    gl.uniform1f(vorticityProgram.uniforms.uDt, SIM_DT);
    blit(velocity.write);
    velocity.swap();

    gl.useProgram(divergenceProgram.program);
    gl.uniform2f(divergenceProgram.uniforms.texelSize, simTexel, simTexel);
    gl.uniform1i(
      divergenceProgram.uniforms.uVelocity,
      bindSimTexture(velocity.read.texture, 0),
    );
    blit(divergence);

    gl.useProgram(clearProgram.program);
    gl.uniform1i(
      clearProgram.uniforms.uTexture,
      bindSimTexture(pressure.read.texture, 0),
    );
    gl.uniform1f(
      clearProgram.uniforms.uValue,
      Math.pow(PRESSURE_DECAY, delta * 60),
    );
    blit(pressure.write);
    pressure.swap();

    gl.useProgram(pressureProgram.program);
    gl.uniform2f(pressureProgram.uniforms.texelSize, simTexel, simTexel);
    gl.uniform1i(
      pressureProgram.uniforms.uDivergence,
      bindSimTexture(divergence.texture, 0),
    );
    for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
      gl.uniform1i(
        pressureProgram.uniforms.uPressure,
        bindSimTexture(pressure.read.texture, 1),
      );
      blit(pressure.write);
      pressure.swap();
    }

    gl.useProgram(gradientProgram.program);
    gl.uniform2f(gradientProgram.uniforms.texelSize, simTexel, simTexel);
    gl.uniform1i(
      gradientProgram.uniforms.uPressure,
      bindSimTexture(pressure.read.texture, 0),
    );
    gl.uniform1i(
      gradientProgram.uniforms.uVelocity,
      bindSimTexture(velocity.read.texture, 1),
    );
    blit(velocity.write);
    velocity.swap();

    gl.useProgram(advectProgram.program);
    gl.uniform2f(advectProgram.uniforms.texelSize, simTexel, simTexel);
    gl.uniform1i(
      advectProgram.uniforms.uVelocity,
      bindSimTexture(velocity.read.texture, 0),
    );
    gl.uniform1i(
      advectProgram.uniforms.uSource,
      bindSimTexture(velocity.read.texture, 0),
    );
    gl.uniform1f(advectProgram.uniforms.uDt, SIM_DT);
    gl.uniform1f(
      advectProgram.uniforms.uDissipation,
      Math.pow(VELOCITY_DISSIPATION, delta * 60),
    );
    blit(velocity.write);
    velocity.swap();

    gl.uniform1i(
      advectProgram.uniforms.uVelocity,
      bindSimTexture(velocity.read.texture, 0),
    );
    gl.uniform1i(
      advectProgram.uniforms.uSource,
      bindSimTexture(flow.read.texture, 1),
    );
    const flowDissipation = 0.9 + 0.55 * 0.08;
    gl.uniform1f(
      advectProgram.uniforms.uDissipation,
      Math.pow(flowDissipation, delta * 60),
    );
    blit(flow.write);
    flow.swap();
  }

  return { applySplat, stepSim, get texture() { return flow.read.texture; } };
}
