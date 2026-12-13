import { GLSL_COMMON } from './common.js';

export const SHADER_STARLIT_CAMPFIRE = `
  ${GLSL_COMMON}

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 m = (u_mouse - 0.5) * 0.08;
    float t = u_time * 0.45;

    // Deep forest midnight sky
    vec3 skyTop = vec3(0.014, 0.022, 0.055);
    vec3 skyLow = vec3(0.042, 0.062, 0.115);
    vec3 col = mix(skyLow, skyTop, smoothstep(0.15, 0.95, uv.y));

    // Volumetric Milky Way galaxy band arcing diagonally across the sky
    vec2 mw = rot2(-0.52) * (p + m * 0.15);
    float band = exp(-pow(mw.y * 3.4, 2.0));
    float dust = fbm5(vec2(mw.x * 2.8, mw.y * 5.2));
    float core = fbm4(vec2(mw.x * 5.5 + 2.1, mw.y * 7.5));
    vec3 mwCol = mix(vec3(0.24, 0.34, 0.62), vec3(0.68, 0.56, 0.84), core);
    col += mwCol * band * smoothstep(0.28, 0.85, dust) * 0.38 * smoothstep(0.18, 0.52, uv.y);

    // Rich crisp starfield
    float s1 = starLayer(p + m * 0.06, 36.0, 0.956, u_time);
    float s2 = starLayer(p + vec2(4.1, 2.7) + m * 0.04, 72.0, 0.972, u_time * 0.8);
    col += vec3(0.92, 0.95, 1.0) * (s1 * 0.95 + s2 * 0.55) * smoothstep(0.18, 0.45, uv.y);

    // Warm flickering campfire atmospheric radiance blooming up from lower center
    float flicker = 0.88 + 0.08 * sin(t * 7.5) + 0.05 * sin(t * 13.3 + 1.4);
    vec2 firePos = vec2(0.5 - m.x * 0.15, -0.04);
    float fireD = length((uv - firePos) * vec2(aspect * 0.85, 1.15));
    vec3 fireWarm = mix(vec3(1.0, 0.46, 0.14), mix(u_accent, vec3(1.0, 0.48, 0.18), 0.65), u_tint * 0.45);
    vec3 fireGold = vec3(1.0, 0.78, 0.36);

    col += fireWarm * exp(-fireD * 2.45) * 0.58 * flicker;
    col += fireGold * exp(-fireD * 5.8) * 0.62 * flicker;

    // Layered atmospheric valley forest horizons (continuous misty silhouettes, no flat triangles)
    float backTrees = 0.25 + 0.065 * ridgedFbm(vec2(uv.x * aspect * 2.4 + m.x * 0.25, 1.8))
                           + 0.024 * vnoise(vec2(uv.x * aspect * 28.0, 4.1));
    float backMask = smoothstep(backTrees + 0.005, backTrees - 0.005, uv.y);
    vec3 backCol = vec3(0.018, 0.026, 0.046) + fireWarm * exp(-fireD * 2.6) * 0.14;
    col = mix(col, backCol, backMask);

    // Valley mist glowing warmly in the firelight
    float mist = fbm4(vec2(uv.x * aspect * 2.6 + t * 0.12, uv.y * 5.0));
    float mistBand = exp(-pow((uv.y - 0.21) * 10.5, 2.0)) * smoothstep(0.32, 0.78, mist);
    col += mix(vec3(0.18, 0.24, 0.38), fireWarm, exp(-fireD * 2.2)) * mistBand * 0.26;

    // Foreground framing silhouettes left/right with warm under-lit rim
    float sideFrame = smoothstep(0.12, 0.52, abs(uv.x - 0.5));
    float fgHeight = 0.12 + sideFrame * (0.14 + 0.055 * vnoise(vec2(uv.x * aspect * 36.0 + m.x * 1.4, 2.2)));
    float fgMask = smoothstep(fgHeight + 0.004, fgHeight - 0.004, uv.y);
    vec3 fgCol = vec3(0.010, 0.012, 0.020) + fireWarm * exp(-fireD * 3.1) * 0.12;
    col = mix(col, fgCol, fgMask);

    // Rising glowing embers & warm forest fireflies drifting upward in turbulent air
    for (int i = 0; i < 18; i++) {
      float fi = float(i);
      vec2 rnd = hash22(vec2(fi * 4.17, fi * 9.31));
      float life = fract(rnd.y + t * (0.14 + rnd.x * 0.12));
      float ex = 0.5 + (rnd.x - 0.5) * (0.28 + life * 0.65) + sin(t * 2.2 + fi * 1.9 + life * 5.0) * 0.04;
      float ey = life * 0.92;
      float d = length((uv - vec2(ex, ey)) * vec2(aspect, 1.0));
      float ember = smoothstep(0.014, 0.001, d) * sin(life * PI) * (0.65 + 0.35 * sin(t * 8.0 + fi));
      col += mix(fireGold, fireWarm, life) * ember * 1.35;
    }

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 10. Topographic Flow — 3D normal-lit silk elevation terrain with smooth anti-aliased contour isolines
export const SHADER_TOPO_WAVES = `
  ${GLSL_COMMON}

  float topoHeight(vec2 p, float t, vec2 m, float rip) {
    vec2 w = vec2(
      fbm4(p * 0.95 + vec2(t * 0.12, -t * 0.08) + m * 0.25),
      fbm4(p * 0.95 + vec2(-t * 0.09, t * 0.11) + vec2(3.7, 6.2))
    );
    float h = fbm4(p * 1.15 + w * 1.15) * 1.35;
    h += sin(p.x * 1.6 + p.y * 1.1 + t * 0.25) * 0.12;
    return h + rip * 0.16;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.35;
    vec2 m = (u_mouse - 0.5) * 0.35;
    float t = u_time * 0.52;
    float rip = rippleField(uv, aspect);

    float eps = 0.008;
    float h0 = topoHeight(p, t, m, rip);
    float hx = topoHeight(p + vec2(eps, 0.0), t, m, rip);
    float hy = topoHeight(p + vec2(0.0, eps), t, m, rip);

    vec2 grad = vec2((hx - h0) / eps, (hy - h0) / eps);
    float gradMag = max(length(grad), 0.08);
    vec3 N = normalize(vec3(-grad.x * 0.45, -grad.y * 0.45, 1.0));

    // Smooth dark silk terrain base lighting
    vec3 L = normalize(vec3(0.42 + m.x * 0.9, 0.52 - m.y * 0.8, 0.75));
    float diff = max(dot(N, L), 0.0);
    float spec = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 28.0);
    float fresnel = pow(1.0 - max(N.z, 0.0), 2.6);

    vec3 linePrimary = mix(vec3(0.10, 0.82, 0.62), u_accent, max(0.35, u_tint));
    vec3 lineSecond  = mix(vec3(0.18, 0.68, 0.92), mix(u_accent, vec3(0.45, 0.92, 0.85), 0.5), u_tint * 0.55);

    vec3 baseCol = mix(vec3(0.018, 0.026, 0.036), vec3(0.048, 0.072, 0.092), smoothstep(0.15, 1.05, h0));
    baseCol += linePrimary * diff * 0.11;
    baseCol += mix(vec3(0.75, 0.95, 0.92), linePrimary, 0.4) * spec * 0.22;
    baseCol += lineSecond * fresnel * 0.18;

    // Gradient-normalized anti-aliased major & minor topographic isolines (crisp at any zoom/DPR!)
    float freq = 14.0;
    float pxWorld = 2.35 / max(u_res.y, 1.0);
    float dMajor = abs(fract(h0 * freq + 0.5) - 0.5) / (gradMag * freq * pxWorld);
    float majorLine = 1.0 - smoothstep(0.65, 1.85, dMajor);

    float freqSub = 28.0;
    float dMinor = abs(fract(h0 * freqSub + 0.5) - 0.5) / (gradMag * freqSub * pxWorld);
    float minorLine = (1.0 - smoothstep(0.55, 1.55, dMinor)) * 0.32;

    vec3 contourCol = mix(lineSecond, linePrimary, smoothstep(0.25, 0.95, h0));
    vec3 col = baseCol + contourCol * (majorLine * (0.48 + 0.42 * diff) + minorLine * 0.28);

    // Soft elevation glow along ridges
    col += linePrimary * smoothstep(0.72, 1.15, h0) * 0.14;

    float vig = smoothstep(1.42, 0.24, length((uv - 0.5) * vec2(1.05, 1.12)));
    col *= mix(0.60, 1.05, vig);

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 11. Outrun Highway — Volumetric retro horizon sun, sculpted peaks & anti-aliased perspective grid
export const SHADER_SYNTHWAVE_HIGHWAY = `
  ${GLSL_COMMON}

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 m = (u_mouse - 0.5) * 0.12;
    float t = u_time * 0.65;

    float horizon = 0.50 - m.y * 0.06;
    vec3 neonPink = mix(vec3(0.96, 0.24, 0.62), u_accent, u_tint * 0.65);
    vec3 neonCyan = mix(vec3(0.14, 0.86, 0.98), mix(u_accent, vec3(0.18, 0.92, 1.0), 0.55), u_tint * 0.45);
    vec3 sunGold  = vec3(1.0, 0.78, 0.26);

    vec3 col = vec3(0.025, 0.012, 0.055);
    float vx = 0.5 - m.x * 0.18;

    if (uv.y >= horizon) {
      float sy = (uv.y - horizon) / (1.0 - horizon);
      vec3 skyTop = vec3(0.028, 0.012, 0.068);
      vec3 skyMid = vec3(0.135, 0.036, 0.245);
      vec3 skyLow = mix(vec3(0.42, 0.085, 0.34), neonPink * 0.55, 0.45);
      col = mix(skyLow, skyMid, smoothstep(0.0, 0.46, sy));
      col = mix(col, skyTop, smoothstep(0.42, 1.0, sy));

      // Crisp retro starfield
      vec2 sp = (uv - 0.5) * vec2(aspect, 1.0);
      float st = starLayer(sp, 38.0, 0.964, u_time);
      col += vec3(1.0, 0.92, 1.0) * st * smoothstep(0.18, 0.72, sy) * 0.82;

      // Glowing atmospheric retro sun with subtle smooth horizontal scanline bands
      vec2 sunPos = vec2(vx, horizon + 0.145);
      float sunD = length((uv - sunPos) * vec2(aspect, 1.0));
      float sunR = 0.185;
      col += mix(neonPink, sunGold, 0.42) * exp(-sunD * 3.8) * 0.58;

      if (sunD < sunR + 0.008) {
        float sunMask = smoothstep(sunR + 0.004, sunR - 0.004, sunD);
        float sunGrad = clamp((uv.y - (sunPos.y - sunR)) / (2.0 * sunR), 0.0, 1.0);
        vec3 sCol = mix(neonPink, vec3(1.0, 0.48, 0.26), smoothstep(0.0, 0.55, sunGrad));
        sCol = mix(sCol, sunGold, smoothstep(0.45, 1.0, sunGrad));

        // Clean anti-aliased atmospheric refraction slices on lower half of sun
        float slicePhase = sin((uv.y - horizon) * 145.0 - t * 1.4);
        float sliceThresh = mix(-0.1, 0.82, smoothstep(0.0, 0.52, sunGrad));
        float sliceMask = smoothstep(sliceThresh - 0.08, sliceThresh + 0.08, slicePhase);
        sCol = mix(col, sCol, max(sliceMask, smoothstep(0.48, 0.62, sunGrad)));
        col = mix(col, sCol * 1.15, sunMask);
      }

      // Sculpted volumetric mountain ridges framing the sun corridor
      float valleyCorridor = smoothstep(0.07, 0.34, abs(uv.x - vx) * aspect);
      float ridge = ridgedFbm(vec2((uv.x - vx) * aspect * 2.8 + 4.1, 1.9));
      float peakH = horizon + valleyCorridor * (0.04 + ridge * 0.145);
      float peakMask = smoothstep(peakH + 0.003, peakH - 0.003, uv.y);
      float rimGlow = exp(-abs(uv.y - peakH) * 130.0) * valleyCorridor;
      vec3 peakCol = mix(vec3(0.045, 0.015, 0.095), vec3(0.018, 0.008, 0.042), smoothstep(peakH, horizon, uv.y));
      col = mix(col, peakCol, peakMask);
      col += neonPink * rimGlow * 0.62;
    } else {
      // Ray-plane perspective highway grid receding cleanly into luminous mist
      float dy = max(horizon - uv.y, 0.0035);
      float z = 0.24 / dy;
      float gx = (uv.x - vx) * aspect * z * 1.55;
      float gz = z + t * 2.15;

      // Analytic screen-space anti-aliasing for silky grid lines at all distances
      vec2 grid = abs(fract(vec2(gx, gz) - 0.5) - 0.5);
      float fwX = max(0.012, z * 0.0085);
      float fwZ = max(0.016, z * 0.012);
      float lx = 1.0 - smoothstep(0.0, fwX * 2.4, grid.x);
      float lz = 1.0 - smoothstep(0.0, fwZ * 2.4, grid.y);
      float distFade = exp(-z * 0.115);

      // Subtle glossy highway reflections under the sun
      vec3 floorBase = mix(vec3(0.075, 0.018, 0.135), vec3(0.016, 0.007, 0.036), smoothstep(0.0, 0.5, horizon - uv.y));
      float sunRef = exp(-abs(uv.x - vx) * aspect * 7.0) * exp(-dy * 4.5);
      floorBase += mix(neonPink, sunGold, 0.35) * sunRef * 0.28;

      // Highway center corridor highlight
      float roadEdge = exp(-pow((abs(gx) - 1.5) * 9.0, 2.0)) * distFade;
      float centerDash = exp(-pow(gx * 16.0, 2.0)) * smoothstep(0.35, 0.5, fract(gz * 0.5)) * distFade;

      col = floorBase;
      col += neonPink * max(lx, lz) * distFade * 0.72;
      col += neonCyan * (roadEdge * 0.85 + centerDash * 0.78);

      float rip = rippleField(uv, aspect);
      col += neonCyan * abs(rip) * 0.35 * distFade;
    }

    // Soft glowing atmospheric horizon bloom unifying sky & floor
    float horBloom = exp(-abs(uv.y - horizon) * 34.0);
    col += mix(neonPink, neonCyan, 0.45) * horBloom * 0.58;

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// ============================================================================
//  5 TRANSPARENT-ALPHA DESKTOP AMBIENT OVERLAY SHADERS
// ============================================================================

