struct Params { size: vec2f, phase: f32, padding: f32 }
@group(0) @binding(0) var<uniform> params: Params;

// Analytic rounded bevel. The DOM clips this material to the live card outline.
@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let half_size = params.size * 0.5;
  let p = (uv - 0.5) * params.size;
  let radius = min(18.0, min(half_size.x, half_size.y));
  let q = abs(p) - half_size + radius;
  let corner = max(q, vec2f(0.0));
  let distance = length(corner) + min(max(q.x, q.y), 0.0) - radius;
  if (distance < -4.5) { return vec4f(0.0); }
  var outward = select(vec2f(0.0, sign(p.y)), vec2f(sign(p.x), 0.0), q.x > q.y);
  if (length(corner) > 0.001) { outward = normalize(corner) * sign(p); }
  let slope = clamp(1.0 + distance / 3.0, 0.0, 1.0);
  let normal = normalize(vec3f(outward * (0.25 + 0.73 * slope), 1.05 - slope));
  let incoming = vec3f(0.0, 0.0, -1.0);
  let reflected = reflect(incoming, normal);
  let transmitted = refract(incoming, normal, 1.0 / 1.5);
  let fresnel = 0.04 + 0.96 * pow(1.0 - normal.z, 5.0);
  let sweep = params.phase * 3.0 - 2.45;
  let light = normalize(vec3f(cos(sweep), sin(sweep), 0.55));
  let gold = vec3f(0.76, 0.49, 0.24);
  let amber = mix(vec3f(0.30, 0.19, 0.11), gold, 0.5 + 0.5 * transmitted.y);
  let softbox = pow(max(dot(reflected, light), 0.0), 9.0);
  let glint = exp(-12.0 * abs(uv.x * 0.76 + uv.y * 0.24 - mix(-0.2, 1.2, params.phase)));
  let color = mix(amber, vec3f(1.0, 0.92, 0.77), fresnel)
    + vec3f(1.0, 0.86, 0.58) * (softbox * 0.85 + glint * 0.80);
  let coverage = min(0.82, glint * 0.7 + softbox * 0.38);
  return vec4f(min(color, vec3f(1.0)) * coverage, coverage);
}
