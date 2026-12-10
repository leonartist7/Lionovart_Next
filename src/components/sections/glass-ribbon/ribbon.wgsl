// Source for public/images/materials/champagne-ribbon.png, baked with vgpu at 1800 x 96.
// Elliptical cross-section of a continuous ribbon under two studio softboxes.
// The artwork layer supplies transmitted colour; this pass adds rim reflections.
@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let phase = uv.x * 6.2831853;
  let middle = 24.0 + 6.0 * sin(2.0 * phase) + 2.0 * sin(3.0 * phase);
  let radius = 4.2 + 1.8 * cos(2.0 * phase + 0.6);
  let face = (uv.y * 48.0 - middle) / radius;
  let coverage = 1.0 - smoothstep(0.91, 1.06, abs(face));
  let slope = (12.0 * cos(2.0 * phase) + 6.0 * cos(3.0 * phase)) * 0.0069813;
  let normal = normalize(vec3f(-slope * face, -face, sqrt(max(0.001, 1.0 - face * face))));
  let reflected = reflect(vec3f(0.0, 0.0, -1.0), normal);
  let rim = 0.04 + 0.96 * pow(1.0 - normal.z, 5.0);
  let strip = pow(max(0.0, dot(reflected, normalize(vec3f(-0.15, 0.91, 0.39)))), 24.0);
  let fill = pow(max(0.0, dot(reflected, normalize(vec3f(0.2, -0.75, 0.6)))), 9.0);
  let light = clamp(0.14 + 0.78 * strip + 0.48 * fill + rim, 0.0, 1.0);
  let alpha = coverage * (0.32 + light * 0.64);
  let champagne = mix(vec3f(0.26, 0.20, 0.18), vec3f(1.0, 0.92, 0.76), light);
  return vec4f(champagne * alpha, alpha);
}
