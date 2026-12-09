/**
 * ============================================================================
 *  WallpaperShaders.js — Studio-Grade WebGL1 GLSL Shader Library for VaultOS
 * ============================================================================
 *  Contains:
 *   - All 11 Full-Scene Live Wallpaper Shaders (ZERO 2D canvas shapes):
 *       1. liquid-obsidian    (Default) Molten dark titanium & smoked glass fluid
 *       2. northern-aurora    Volumetric ray-integrated northern lights curtains
 *       3. black-hole         Relativistic gravitational lensing & accretion disk
 *       4. dynamic-alpine     24-hour physical sky, volumetric clouds & alpine ridges
 *       5. rain-glass         Refractive droplets & streaks over creamy night bokeh
 *       6. ocean-caustics     Volumetric underwater sunbeams & Voronoi caustics
 *       7. sakura-river       Moonlit reflective water, lantern mist & blossom bokeh
 *       8. ringed-planet      Raymarched gas giant with shadowed Cassini ice rings
 *       9. starlit-campfire   Volumetric Milky Way sky, pine mist & rising embers
 *      10. topo-waves         3D normal-lit silk terrain with anti-aliased isolines
 *      11. synthwave-highway  Atmospheric retro sun, sculpted peaks & glowing grid
 *
 *   - All 5 Transparent-Alpha Desktop Ambient Overlay Shaders:
 *       1. aurora             Volumetric additive northern-lights ribbons
 *       2. rain               Refractive rain streaks & soft glass beads
 *       3. bokeh              Creamy optical lens depth orbs
 *       4. cyber-horizon      Anti-aliased glowing perspective floor grid
 *       5. matrix             Understated luminous obsidian glyph streams
 *
 *  Strict WebGL1 / GLSL ES 1.00 compatibility (no required extensions) so
 *  every Chromebook, desktop, iPad, and Android/iOS GPU compiles cleanly.
 * ============================================================================
 */

export const FULLSCREEN_VERT_SRC = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Shared math, noise, FBM, ACES tonemapping, and anti-banding micro-dither
const GLSL_COMMON = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
  uniform vec2 u_res;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform vec3 u_accent;
  uniform float u_tint;
  uniform float u_hour;
  uniform float u_intensity;
  uniform vec4 u_ripples[4];
  uniform vec4 u_audio;

  const float PI = 3.14159265359;
  const float TAU = 6.28318530718;

  mat2 rot2(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = m * p * 2.02 + vec2(13.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  float fbm5(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = m * p * 2.03 + vec2(7.1, 15.3);
      a *= 0.5;
    }
    return v;
  }

  float ridgedFbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
      v += a * n * n;
      p = m * p * 2.08 + vec2(5.2, 11.4);
      a *= 0.5;
    }
    return v;
  }

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  // Ultra-fine triangular screen-space dither + subtle audio-reactive luminance & bloom
  vec3 applyDither(vec3 col, vec2 fragCoord) {
    float bass = u_audio.x;
    float beat = u_audio.w;
    if (bass + beat > 0.001) {
      vec2 uv = fragCoord / max(u_res, vec2(1.0));
      float radial = exp(-length((uv - vec2(0.5, 0.56)) * vec2(1.35, 1.0)) * 2.1);
      vec3 audioTint = mix(vec3(0.84, 0.88, 1.0), u_accent, 0.72);
      col *= (1.0 + bass * 0.14 + beat * 0.16);
      col += audioTint * radial * (bass * 0.075 + beat * 0.095);
    }
    float d = hash12(fragCoord + fract(u_time) * 0.01) - 0.5;
    return clamp(col + d * (1.0 / 255.0), 0.0, 1.0);
  }

  float starLayer(vec2 uv, float scale, float density, float t) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 rnd = hash22(id);
    if (rnd.x < density) return 0.0;
    vec2 off = (rnd - 0.5) * 0.72;
    float d = length(f - off);
    float size = mix(0.014, 0.045, fract(rnd.y * 17.3));
    float tw = 0.62 + 0.38 * sin(t * (1.4 + rnd.y * 3.0) + rnd.x * TAU);
    return smoothstep(size, 0.0, d) * tw;
  }

  float rippleField(vec2 uv, float aspect) {
    float sum = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 rp = u_ripples[i];
      if (rp.z > 0.001 && rp.z < 2.4) {
        vec2 d = (uv - rp.xy) * vec2(aspect, 1.0);
        float dist = length(d);
        float front = rp.z * 0.52;
        float ring = exp(-pow((dist - front) * 14.0, 2.0));
        float wave = sin((dist - front) * 32.0) * ring * (1.0 - rp.z / 2.4) * rp.w;
        sum += wave;
      }
    }
    return sum;
  }
`;

// ============================================================================
//  11 FULL-SCENE LIVE WALLPAPER FRAGMENT SHADERS
// ============================================================================

// 1. Liquid Obsidian (New Default) — Molten metallic dark glass with Fresnel & light drift
const SHADER_LIQUID_OBSIDIAN = `
  ${GLSL_COMMON}

  float surfaceHeight(vec2 p, float t, vec2 mOff, float rip) {
    vec2 q = vec2(
      fbm4(p * 1.15 + vec2(t * 0.10, -t * 0.08) + mOff * 0.25),
      fbm4(p * 1.15 + vec2(-t * 0.07, t * 0.11) + vec2(4.2, 1.9))
    );
    vec2 r = vec2(
      fbm4(p * 1.45 + 2.35 * q + vec2(1.7, 9.2) + t * 0.06),
      fbm4(p * 1.45 + 2.35 * q + vec2(8.3, 2.8) - t * 0.05)
    );
    float h = fbm4(p * 1.1 + 1.85 * r + mOff * 0.14);
    float folds = sin(p.x * 2.2 + r.x * 4.5 + t * 0.18) * 0.14;
    return h + folds + rip * 0.18;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 1.95;
    float t = u_time * 0.72;
    vec2 mOff = (u_mouse - 0.5) * 0.55;
    float rip = rippleField(uv, aspect);

    // Analytic finite-difference normal for crisp liquid-metal specular lighting
    float eps = 0.012;
    float h0 = surfaceHeight(p, t, mOff, rip);
    float hx = surfaceHeight(p + vec2(eps, 0.0), t, mOff, rip);
    float hy = surfaceHeight(p + vec2(0.0, eps), t, mOff, rip);
    vec3 N = normalize(vec3((h0 - hx) / eps * 0.42, (h0 - hy) / eps * 0.42, 1.0));

    // Smoothly drifting key light guided subtly by pointer/touch
    vec3 L1 = normalize(vec3(0.45 + mOff.x * 1.35, 0.55 - mOff.y * 1.15, 0.78));
    vec3 L2 = normalize(vec3(-0.75, -0.45, 0.55));
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);

    float diff1 = max(dot(N, L1), 0.0);
    float spec1 = pow(max(dot(N, H1), 0.0), 42.0);
    float specWide = pow(max(dot(N, H1), 0.0), 9.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 22.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

    // Base dark titanium & smoked obsidian palette
    vec3 baseDark = vec3(0.022, 0.024, 0.036);
    vec3 baseMid  = vec3(0.065, 0.068, 0.105);
    vec3 silver   = vec3(0.68, 0.74, 0.86);
    vec3 defaultAccent = vec3(0.56, 0.39, 0.96);
    vec3 coolRim  = vec3(0.24, 0.72, 0.94);

    vec3 acc = mix(defaultAccent, u_accent, max(0.38, u_tint));
    vec3 secondary = mix(coolRim, acc.gbr * 0.9 + vec3(0.12), u_tint * 0.55);

    vec3 col = mix(baseDark, baseMid, smoothstep(0.18, 0.88, h0));
    col += mix(baseMid, acc * 0.42, 0.48) * diff1 * 0.52;
    col += mix(silver, acc, 0.45) * specWide * 0.24;
    col += mix(vec3(0.92, 0.95, 1.0), acc * 1.25, 0.32) * spec1 * 0.72;
    col += secondary * spec2 * 0.34;
    col += mix(acc, secondary, 0.5 + 0.5 * N.x) * fresnel * 0.58;

    // Gentle vignette preserving deep obsidian corners for icons/widgets
    float vig = smoothstep(1.38, 0.22, length((uv - 0.5) * vec2(1.05, 1.15)));
    col *= mix(0.66, 1.05, vig);

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 2. Northern Aurora — Ray-integrated volumetric light curtains over twilight starfield
const SHADER_NORTHERN_AURORA = `
  ${GLSL_COMMON}

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float t = u_time * 0.35;
    vec2 m = (u_mouse - 0.5) * 0.22;

    // Deep arctic zenith to misty horizon sky
    vec3 skyTop = vec3(0.015, 0.028, 0.068);
    vec3 skyMid = vec3(0.032, 0.065, 0.125);
    vec3 skyLow = vec3(0.045, 0.115, 0.165);
    vec3 col = mix(skyLow, skyMid, smoothstep(0.0, 0.48, uv.y));
    col = mix(col, skyTop, smoothstep(0.42, 1.0, uv.y));

    // Crisp multi-scale twinkling starfield
    float s1 = starLayer(p + m * 0.05, 42.0, 0.965, u_time);
    float s2 = starLayer(p * 1.3 + vec2(3.1, 1.7) + m * 0.03, 78.0, 0.978, u_time * 0.8);
    col += vec3(0.84, 0.91, 1.0) * (s1 * 0.85 + s2 * 0.55) * smoothstep(0.14, 0.55, uv.y);

    // Ray-integrated volumetric aurora sheets
    vec3 auroraAccum = vec3(0.0);
    vec3 cEmerald = mix(vec3(0.10, 0.92, 0.64), u_accent, u_tint * 0.52);
    vec3 cCyan    = mix(vec3(0.14, 0.72, 0.98), mix(u_accent, vec3(0.2, 0.9, 0.95), 0.5), u_tint * 0.42);
    vec3 cViolet  = mix(vec3(0.56, 0.24, 0.92), u_accent * 0.95, u_tint * 0.65);

    for (int i = 0; i < 14; i++) {
      float fi = float(i) / 14.0;
      float z = 0.75 + fi * 1.65;
      vec2 sp = vec2(p.x / z + m.x * (0.4 + fi * 0.5), p.y * 1.15 - 0.06 + fi * 0.05);

      float wave = sin(sp.x * 2.4 + t * 0.9 + fi * 1.8) * 0.16
                 + sin(sp.x * 4.8 - t * 0.65 + fi * 2.5) * 0.065;
      float bandY = sp.y - wave - 0.08;

      // Vertical curtain striations
      float rays = fbm4(vec2(sp.x * 6.5 + t * 0.28, fi * 2.1 + t * 0.12));
      float fine = vnoise(vec2(sp.x * 26.0 - t * 0.5, sp.y * 2.4));
      float curtain = exp(-abs(bandY) * (7.0 + fi * 3.5)) * smoothstep(-0.22, 0.06, bandY);
      curtain *= smoothstep(0.28, 0.86, rays * 0.78 + fine * 0.34);

      vec3 bandCol = mix(cEmerald, cCyan, smoothstep(-0.02, 0.18, bandY));
      bandCol = mix(bandCol, cViolet, smoothstep(0.14, 0.36, bandY));

      auroraAccum += bandCol * curtain * (0.145 * (1.0 - fi * 0.42));
    }

    // Subtle pointer ripple shimmer
    float rip = rippleField(uv, aspect);
    auroraAccum *= (1.0 + rip * 0.18);
    col += auroraAccum * smoothstep(0.06, 0.26, uv.y);

    // Atmospheric distant snow-ridge silhouette at very bottom with soft green aurora bounce
    float ridge = 0.10 + 0.055 * ridgedFbm(vec2(p.x * 2.1 + 1.4, 2.3))
                       + 0.025 * fbm4(vec2(p.x * 5.2, 0.7));
    float ridgeMask = smoothstep(ridge + 0.008, ridge - 0.004, uv.y);
    vec3 ridgeCol = vec3(0.012, 0.020, 0.036) + cEmerald * 0.06 * smoothstep(ridge - 0.04, ridge, uv.y);
    col = mix(col, ridgeCol, ridgeMask);

    // Subtle atmospheric horizon reflection mist
    float mist = exp(-pow((uv.y - ridge) * 14.0, 2.0));
    col += mix(cEmerald, cCyan, 0.5) * mist * 0.11;

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 3. Gargantua Black Hole — Relativistic gravitational lensing & glowing accretion disk
const SHADER_BLACK_HOLE = `
  ${GLSL_COMMON}

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 m = (u_mouse - 0.5) * 0.14;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.15 - m;

    // Slight cinematic tilt matching Interstellar framing
    p = rot2(-0.14) * p;

    float r = length(p);
    float ang = atan(p.y, p.x);
    float t = u_time * 0.42;
    float ehR = 0.255;

    // Gravitational lensing bends background starfield around event horizon
    vec2 lensedP = p * (1.0 + 0.16 / max(r * r, 0.055));
    vec3 col = vec3(0.008, 0.008, 0.015);
    float bgNeb = fbm4(lensedP * 1.4 + vec2(t * 0.04, -t * 0.02));
    vec3 nebTint = mix(vec3(0.14, 0.08, 0.22), u_accent * 0.24, u_tint * 0.65);
    col += nebTint * pow(bgNeb, 2.4) * 0.42;

    float stars = starLayer(lensedP, 26.0, 0.962, u_time)
                + starLayer(lensedP + vec2(4.2, 2.1), 52.0, 0.976, u_time * 0.7) * 0.65;
    col += vec3(0.92, 0.94, 1.0) * stars * smoothstep(ehR, ehR + 0.16, r);

    // Accretion disk color ramp (gold-white core -> molten amber -> deep crimson/accent)
    vec3 hotCore = vec3(1.0, 0.94, 0.80);
    vec3 midGlow = mix(vec3(0.98, 0.56, 0.18), mix(u_accent, vec3(1.0, 0.62, 0.28), 0.45), u_tint * 0.6);
    vec3 outerGlow = mix(vec3(0.46, 0.14, 0.08), u_accent * 0.55, u_tint * 0.7);

    // 1) Main equatorial swirling accretion disk (compressed perspective ellipse)
    vec2 eq = vec2(p.x, p.y * 4.4);
    float eqR = length(eq);
    float eqAng = atan(eq.y, eq.x);
    float swirl1 = fbm5(vec2(eqR * 7.2 - t * 0.35, eqAng * 2.2 + 2.8 / max(eqR, 0.22) - t * 1.1));
    float swirl2 = fbm4(vec2(eqR * 13.0, eqAng * 4.0 - t * 1.7));
    float diskBand = smoothstep(ehR * 0.98, ehR + 0.12, eqR) * exp(-max(eqR - ehR - 0.05, 0.0) * 2.45);
    float diskPlane = exp(-abs(p.y) * (12.5 + eqR * 6.0));
    float doppler = 0.72 + 0.42 * smoothstep(-0.7, 0.7, -p.x);
    float diskLum = diskBand * diskPlane * (0.58 + 0.78 * swirl1 + 0.32 * swirl2) * doppler;

    vec3 diskCol = mix(outerGlow, midGlow, smoothstep(0.08, 0.52, diskLum));
    diskCol = mix(diskCol, hotCore, smoothstep(0.45, 1.05, diskLum));

    // 2) Gravitationally lensed upper & lower arched halo of the far side of the disk
    float bendDist = abs(r - (ehR + 0.075 + 0.045 * exp(-abs(p.x) * 2.2)));
    float archBand = exp(-bendDist * 13.5) * smoothstep(0.02, 0.32, abs(p.y));
    float archSwirl = fbm4(vec2(r * 9.5 - t * 0.25, ang * 3.0 + t * 0.9));
    float archLum = archBand * (0.52 + 0.68 * archSwirl) * (0.78 + 0.28 * (-p.x));
    vec3 archCol = mix(outerGlow, midGlow, smoothstep(0.05, 0.48, archLum));
    archCol = mix(archCol, hotCore, smoothstep(0.42, 0.95, archLum));

    // 3) Razor-sharp Einstein photon ring hugging the event horizon
    float photonRing = exp(-pow((r - (ehR + 0.012)) * 46.0, 2.0));
    vec3 photonCol = mix(hotCore, midGlow, 0.35) * photonRing * (1.25 + 0.35 * sin(ang * 2.0 - t * 2.2));

    // Occlude back half behind the black shadow, keep front equatorial slice in front
    float frontMask = smoothstep(-0.03, 0.05, -p.y);
    float shadowMask = smoothstep(ehR - 0.008, ehR + 0.010, r);

    col += archCol * archLum * 1.15 * shadowMask;
    col *= shadowMask;
    col += photonCol;
    col += diskCol * diskLum * 1.45 * max(shadowMask, frontMask);

    // Subtle soft atmospheric bloom around the entire singularity
    col += midGlow * exp(-r * 2.35) * 0.18;

    float rip = rippleField(uv, aspect);
    col += midGlow * abs(rip) * 0.22;

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 4. Alpine Horizon (Real-Time 24h) — Volumetric clouds, physical sky & atmospheric mountain ridges
const SHADER_DYNAMIC_ALPINE = `
  ${GLSL_COMMON}

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 m = (u_mouse - 0.5) * 0.08;
    float h = mod(u_hour, 24.0);
    float t = u_time * 0.22;

    // Continuous 24-hour astronomical elevation (-1 midnight .. +1 solar noon)
    float sunPhase = (h - 6.0) / 12.0 * PI;
    float sunElev = sin(sunPhase);
    float dayAmt   = smoothstep(-0.18, 0.38, sunElev);
    float golden   = exp(-pow((sunElev - 0.05) * 4.4, 2.0));
    float nightAmt = 1.0 - smoothstep(-0.32, 0.14, sunElev);

    // Physical sky color blending (night -> dawn/dusk golden -> clear alpine day)
    vec3 nightTop = vec3(0.015, 0.028, 0.075);
    vec3 nightLow = vec3(0.055, 0.085, 0.165);
    vec3 goldTop  = vec3(0.095, 0.145, 0.285);
    vec3 goldLow  = vec3(0.92, 0.44, 0.30);
    vec3 dayTop   = vec3(0.085, 0.29, 0.58);
    vec3 dayLow   = vec3(0.56, 0.77, 0.92);

    vec3 skyTop = mix(nightTop, dayTop, dayAmt);
    skyTop = mix(skyTop, goldTop, golden * 0.72);
    vec3 skyLow = mix(nightLow, dayLow, dayAmt);
    skyLow = mix(skyLow, goldLow, golden * 0.85);
    if (u_tint > 0.01) {
      skyLow = mix(skyLow, mix(skyLow, u_accent, 0.28), u_tint);
    }

    vec3 col = mix(skyLow, skyTop, pow(clamp(uv.y, 0.0, 1.0), 0.65));

    // Sun & Moon positions across the sky arc
    float arcX = 0.5 - cos(sunPhase) * 0.36 - m.x * 0.25;
    float arcY = 0.24 + sunElev * 0.48 - m.y * 0.2;
    vec2 sunPos = vec2(arcX, arcY);
    float sunDist = length((uv - sunPos) * vec2(aspect, 1.0));
    if (dayAmt + golden > 0.05) {
      vec3 sunCol = mix(vec3(1.0, 0.58, 0.32), vec3(1.0, 0.96, 0.86), dayAmt);
      col += sunCol * exp(-sunDist * 4.2) * (0.45 + golden * 0.45) * clamp(dayAmt + golden, 0.0, 1.0);
      col += sunCol * smoothstep(0.038, 0.012, sunDist) * 1.15 * clamp(dayAmt + golden * 0.7, 0.0, 1.0);
    }

    vec2 moonPos = vec2(0.5 + cos(sunPhase) * 0.34 - m.x * 0.2, 0.26 - sunElev * 0.44 - m.y * 0.15);
    float moonDist = length((uv - moonPos) * vec2(aspect, 1.0));
    if (nightAmt > 0.05) {
      col += vec3(0.68, 0.80, 1.0) * exp(-moonDist * 8.5) * 0.32 * nightAmt;
      col += vec3(0.92, 0.95, 1.0) * smoothstep(0.026, 0.016, moonDist) * 0.95 * nightAmt;
    }

    // Starfield during dusk/night
    if (nightAmt > 0.02) {
      vec2 sp = (uv - 0.5) * vec2(aspect, 1.0);
      float st = starLayer(sp, 40.0, 0.964, u_time) + starLayer(sp + 2.3, 76.0, 0.978, u_time * 0.7) * 0.6;
      col += vec3(0.88, 0.93, 1.0) * st * nightAmt * smoothstep(0.24, 0.68, uv.y);
    }

    // Soft volumetric drifting clouds lit by current time of day
    vec2 cloudUv = vec2(uv.x * aspect * 1.45 + t * 0.09, uv.y * 2.8);
    float cl = fbm5(cloudUv + vec2(fbm4(cloudUv * 1.2 + t * 0.04) * 0.35, 0.0));
    float clMask = smoothstep(0.46, 0.82, cl) * smoothstep(0.26, 0.56, uv.y) * smoothstep(0.98, 0.68, uv.y);
    vec3 clLit = mix(vec3(0.16, 0.22, 0.34), vec3(0.95, 0.97, 1.0), dayAmt);
    clLit = mix(clLit, vec3(1.0, 0.68, 0.50), golden * 0.82);
    col = mix(col, clLit, clMask * (0.28 + 0.32 * dayAmt + 0.24 * golden));

    // 4 Continuous Fractal Alpine Ridge Layers with Atmospheric Aerial Perspective
    vec3 mistCol = mix(skyLow, vec3(0.75, 0.84, 0.94), dayAmt * 0.35);
    mistCol = mix(mistCol, vec3(0.96, 0.62, 0.44), golden * 0.5);

    for (int layer = 0; layer < 4; layer++) {
      float fl = float(layer) / 3.0;
      float scale = 1.65 + fl * 1.35;
      float px = uv.x * aspect * scale + fl * 7.3 + m.x * (0.18 + fl * 0.55);
      float baseH = 0.44 - fl * 0.088 - m.y * (0.04 + fl * 0.14);
      float amp = 0.175 - fl * 0.025;

      float ridge = ridgedFbm(vec2(px, 1.4 + fl * 3.1));
      float detail = fbm4(vec2(px * 3.4, 5.2 + fl * 2.0)) * 0.032;
      float height = baseH + ridge * amp + detail;

      // Finite-difference slope for crisp alpine snow-crest illumination
      float ridgeR = ridgedFbm(vec2(px + 0.02, 1.4 + fl * 3.1));
      float slope = (ridgeR - ridge) * 28.0;

      vec3 rockDark = mix(vec3(0.032, 0.048, 0.088), vec3(0.095, 0.135, 0.195), dayAmt);
      rockDark = mix(rockDark, vec3(0.07, 0.055, 0.095), golden * 0.45);
      // Closer ridges get deeper obsidian tone; farther ridges blend into atmospheric haze
      vec3 layerCol = mix(mistCol * 0.62, rockDark * (0.92 - fl * 0.52), smoothstep(-0.1, 1.0, fl));

      // Directional rim/snow highlight on sun-facing slopes
      float lightDir = sunPos.x > 0.5 ? 1.0 : -1.0;
      float snowCrest = smoothstep(0.42, 0.85, ridge) * smoothstep(-0.1, 0.65, slope * lightDir);
      vec3 snowTint = mix(vec3(0.32, 0.46, 0.68), vec3(0.95, 0.97, 1.0), dayAmt);
      snowTint = mix(snowTint, vec3(1.0, 0.72, 0.54), golden * 0.78);
      layerCol += snowTint * snowCrest * (0.28 - fl * 0.05);

      // Soft valley fog nestled at the base of each ridge
      float fogBand = smoothstep(height - 0.16, height, uv.y);
      layerCol = mix(layerCol, mistCol * (0.55 - fl * 0.12), (1.0 - fogBand) * (0.48 - fl * 0.1));

      float mask = smoothstep(height + 0.0035, height - 0.0035, uv.y);
      col = mix(col, layerCol, mask);

      // Drifting translucent mist ribbon between mountain valleys
      if (layer < 3) {
        float mistNoise = fbm4(vec2(uv.x * aspect * 2.2 - t * (0.14 + fl * 0.07), uv.y * 5.0 + fl * 2.0));
        float valleyFog = exp(-pow((uv.y - (baseH + 0.02)) * 16.0, 2.0)) * smoothstep(0.34, 0.78, mistNoise);
        col = mix(col, mistCol, valleyFog * (0.22 - fl * 0.04));
      }
    }

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 5. Rain on Glass — Refractive droplets & sliding trails over creamy nocturnal city bokeh
const SHADER_RAIN_GLASS = `
  ${GLSL_COMMON}

  vec3 bokehBackdrop(vec2 uv, float aspect, float t) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    // Deep rainy nocturnal glass gradient
    vec3 bg = mix(vec3(0.028, 0.036, 0.068), vec3(0.012, 0.016, 0.034), smoothstep(0.0, 1.0, uv.y));

    // Soft distant horizon warm/cool glow
    bg += vec3(0.12, 0.06, 0.14) * exp(-pow((uv.y - 0.36) * 3.2, 2.0));
    bg += vec3(0.04, 0.10, 0.16) * exp(-pow((uv.y - 0.45) * 2.8, 2.0));

    // Creamy out-of-focus city bokeh circles (pure optical lens falloff)
    vec3 cRose  = mix(vec3(0.96, 0.34, 0.52), u_accent, u_tint * 0.45);
    vec3 cCyan  = mix(vec3(0.22, 0.78, 0.96), mix(u_accent, vec3(0.2, 0.85, 1.0), 0.5), u_tint * 0.45);
    vec3 cAmber = vec3(0.98, 0.66, 0.28);

    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      vec2 rnd = hash22(vec2(fi * 3.17, fi * 7.41 + 1.3));
      vec2 pos = vec2((rnd.x - 0.5) * aspect * 1.15, (rnd.y - 0.5) * 0.92);
      pos.x += sin(t * 0.18 + fi) * 0.02;
      float rad = mix(0.045, 0.135, fract(rnd.x * 11.7));
      float d = length(p - pos);
      // Soft lens bokeh disc with faint bright rim
      float disc = smoothstep(rad, rad * 0.68, d);
      float rim = smoothstep(rad * 0.55, rad * 0.92, d) * disc;
      float pulse = 0.72 + 0.28 * sin(t * (0.6 + rnd.y * 1.1) + fi * 2.1);

      vec3 bCol = (mod(fi, 3.0) < 0.5) ? cRose : (mod(fi, 3.0) < 1.5 ? cCyan : cAmber);
      bg += bCol * (disc * 0.20 + rim * 0.12) * pulse;
    }
    return bg;
  }

  // Procedural sliding droplet layer returning refraction offset (xy) and trail wetness (z)
  vec3 rainLayer(vec2 uv, float t, float scale) {
    vec2 st = uv * vec2(scale * 1.15, scale * 0.42);
    float colShift = hash12(vec2(floor(st.x), 3.7));
    st.y += t * (0.28 + colShift * 0.18) + colShift * 6.0;

    vec2 id = floor(st);
    vec2 f = fract(st) - 0.5;
    vec2 rnd = hash22(id);

    // Wiggle horizontally like real surface tension on glass
    float wiggle = sin(t * 1.1 + rnd.x * TAU + uv.y * 12.0) * 0.14;
    float dropX = (rnd.x - 0.5) * 0.52 + wiggle * (0.5 - abs(rnd.x - 0.5));
    float dropY = -sin(t * 0.65 + rnd.y * TAU) * 0.24;

    vec2 dVec = (f - vec2(dropX, dropY)) * vec2(1.0, 2.35);
    float drop = smoothstep(0.24, 0.04, length(dVec));

    // Trailing micro-beads left behind the sliding drop
    vec2 trailUv = f - vec2(dropX, 0.0);
    float above = smoothstep(dropY - 0.02, dropY + 0.12, f.y);
    float trailBeads = smoothstep(0.095, 0.02, length(vec2(trailUv.x * 1.55, fract(f.y * 6.0) - 0.5))) * above * (1.0 - smoothstep(0.15, 0.5, f.y));

    float mask = clamp(drop + trailBeads * 0.65, 0.0, 1.0);
    vec2 refr = dVec * drop * 0.18 + vec2(trailUv.x, 0.0) * trailBeads * 0.06;
    return vec3(refr, mask);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 m = (u_mouse - 0.5) * 0.04;
    float t = u_time * 0.72;

    vec2 rUv = vec2(uv.x * aspect, uv.y);
    vec3 l1 = rainLayer(rUv, t, 8.5);
    vec3 l2 = rainLayer(rUv + vec2(1.7, 0.4), t * 0.78, 14.5);

    // Fine static condensation mist droplets
    vec2 micro = fract(rUv * 34.0) - 0.5;
    vec2 mid = floor(rUv * 34.0);
    vec2 mr = hash22(mid);
    float microDrop = smoothstep(0.16, 0.04, length(micro - (mr - 0.5) * 0.45)) * step(0.55, mr.x);

    vec2 totalRefr = l1.xy + l2.xy * 0.65 + (micro * microDrop * 0.025);
    float wetness = clamp(l1.z + l2.z * 0.7 + microDrop * 0.3, 0.0, 1.0);

    // Sample refracted bokeh backdrop + subtle chromatic dispersion inside droplets
    vec2 sampleUv = uv + m - totalRefr * 0.45;
    vec3 colR = bokehBackdrop(sampleUv + totalRefr * 0.06, aspect, t);
    vec3 colG = bokehBackdrop(sampleUv, aspect, t);
    vec3 colB = bokehBackdrop(sampleUv - totalRefr * 0.06, aspect, t);
    vec3 col = vec3(colR.r, colG.g, colB.b);

    // Subtle frosted condensation haze between droplets
    float fog = (1.0 - wetness * 0.85) * 0.16;
    col = mix(col, col * 0.82 + vec3(0.03, 0.045, 0.075), fog);

    // Crisp specular glass rim highlights on droplets
    float spec = pow(clamp(length(totalRefr) * 7.5, 0.0, 1.0), 2.2);
    col += vec3(0.75, 0.88, 1.0) * spec * 0.42;

    float rip = rippleField(uv, aspect);
    col += vec3(0.32, 0.72, 0.96) * abs(rip) * 0.12;

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 6. Deep Ocean Caustics — Volumetric underwater sunbeam shafts & shimmering Voronoi caustics
const SHADER_OCEAN_CAUSTICS = `
  ${GLSL_COMMON}

  float causticPattern(vec2 p, float t) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float md1 = 8.0;
    float md2 = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = hash22(i + g);
        o = 0.5 + 0.42 * sin(t * 0.85 + TAU * o);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md1) {
          md2 = md1;
          md1 = d;
        } else if (d < md2) {
          md2 = d;
        }
      }
    }
    return pow(clamp(1.0 - (sqrt(md2) - sqrt(md1)) * 1.45, 0.0, 1.0), 3.4);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 m = (u_mouse - 0.5) * 0.16;
    float t = u_time * 0.55;

    // Deep pelagic abyssal blue-teal depth gradient
    vec3 deepAbyss = vec3(0.010, 0.032, 0.068);
    vec3 midOcean  = vec3(0.022, 0.105, 0.175);
    vec3 surfGlow  = mix(vec3(0.08, 0.36, 0.48), u_accent * 0.55, u_tint * 0.45);
    vec3 col = mix(deepAbyss, midOcean, smoothstep(0.0, 0.72, uv.y));
    col = mix(col, surfGlow, smoothstep(0.62, 1.05, uv.y));

    // Volumetric underwater light shafts slanting from surface
    vec2 rayCoord = vec2((p.x + m.x * 0.5) * 1.45 - (1.0 - uv.y) * 0.48, uv.y * 0.35);
    float shafts = fbm4(vec2(rayCoord.x * 3.8 + t * 0.18, rayCoord.y + t * 0.08));
    float shafts2 = vnoise(vec2(rayCoord.x * 8.5 - t * 0.24, 1.2));
    float rayMask = pow(clamp(shafts * 0.75 + shafts2 * 0.35, 0.0, 1.0), 2.1);
    rayMask *= smoothstep(0.04, 0.95, uv.y) * exp(-abs(p.x - 0.05) * 0.85);
    vec3 causticTint = mix(vec3(0.24, 0.86, 0.96), mix(u_accent, vec3(0.35, 0.92, 1.0), 0.45), u_tint * 0.55);
    col += causticTint * rayMask * 0.46;

    // Dual-layer animated Voronoi caustics projected across depth
    float rip = rippleField(uv, aspect);
    vec2 cUv1 = p * 3.4 + vec2(t * 0.14, -t * 0.11) + m * 0.35 + rip * 0.12;
    vec2 cUv2 = rot2(0.45) * (p * 5.2 - vec2(t * 0.18, t * 0.09)) - m * 0.2;
    float c1 = causticPattern(cUv1, t);
    float c2 = causticPattern(cUv2, t * 1.15);
    float caustics = (c1 * 0.68 + c2 * 0.46) * (0.28 + 0.72 * smoothstep(0.05, 0.92, uv.y));
    col += causticTint * caustics * 0.58;

    // Luminous gentle suspended plankton/micro-bubbles
    float b1 = starLayer(p - vec2(0.0, t * 0.04), 22.0, 0.965, u_time * 0.6);
    float b2 = starLayer(p - vec2(t * 0.015, t * 0.07), 38.0, 0.975, u_time * 0.9);
    col += mix(vec3(0.65, 0.96, 1.0), causticTint, 0.5) * (b1 * 0.45 + b2 * 0.35);

    // Subtle abyssal vignette
    float vig = smoothstep(1.35, 0.25, length((uv - 0.5) * vec2(1.0, 1.15)));
    col *= mix(0.62, 1.04, vig);

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 7. Sakura River — Volumetric moonlit twilight, shimmering river reflections & drifting blossom bokeh
const SHADER_SAKURA_RIVER = `
  ${GLSL_COMMON}

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 m = (u_mouse - 0.5) * 0.08;
    float t = u_time * 0.42;

    float horizon = 0.46;
    vec3 skyTop = vec3(0.032, 0.028, 0.078);
    vec3 skyMid = vec3(0.115, 0.068, 0.165);
    vec3 skyLow = vec3(0.245, 0.125, 0.215);
    vec3 blossomTint = mix(vec3(0.98, 0.58, 0.74), mix(u_accent, vec3(1.0, 0.62, 0.78), 0.55), u_tint * 0.5);

    vec2 moonPos = vec2(0.64 - m.x * 0.22, 0.74 - m.y * 0.14);
    float moonD = length((uv - moonPos) * vec2(aspect, 1.0));

    // Helper-style sky evaluation (used above horizon and reflected below)
    vec3 col;
    if (uv.y >= horizon) {
      float sy = (uv.y - horizon) / (1.0 - horizon);
      col = mix(skyLow, skyMid, smoothstep(0.0, 0.48, sy));
      col = mix(col, skyTop, smoothstep(0.42, 1.0, sy));

      // Stars & soft twilight cloud wisps
      float st = starLayer(p, 44.0, 0.968, u_time);
      col += vec3(0.94, 0.90, 1.0) * st * smoothstep(0.15, 0.75, sy) * 0.75;

      float cl = fbm4(vec2(uv.x * aspect * 1.8 + t * 0.06, sy * 3.2));
      col = mix(col, mix(skyLow, blossomTint, 0.35), smoothstep(0.46, 0.82, cl) * 0.24 * (1.0 - sy * 0.6));

      // Luminous full moon with soft atmospheric bloom
      col += vec3(1.0, 0.86, 0.90) * exp(-moonD * 6.5) * 0.45;
      col += vec3(1.0, 0.96, 0.97) * smoothstep(0.056, 0.044, moonD) * 1.15;

      // Distant misty mountain bank silhouette along the horizon
      float bankH = horizon + 0.025 + 0.055 * ridgedFbm(vec2(uv.x * aspect * 1.9 + 2.4 + m.x * 0.4, 1.5));
      float bankMask = smoothstep(bankH + 0.004, bankH - 0.004, uv.y);
      col = mix(col, vec3(0.032, 0.024, 0.055), bankMask);

      // Soft distant warm paper-lantern glow along the shoreline
      float lanternGlow = exp(-pow((uv.y - horizon - 0.015) * 26.0, 2.0))
                        * (0.45 + 0.55 * sin(uv.x * 18.0 + 1.2) * sin(uv.x * 7.0));
      col += vec3(1.0, 0.58, 0.34) * max(lanternGlow, 0.0) * 0.24;
    } else {
      // Shimmering reflective nocturnal river surface
      float depth = (horizon - uv.y) / horizon;
      float rip = rippleField(uv, aspect);
      float wNoise = fbm4(vec2(uv.x * aspect * 6.0 + t * 0.25, depth * 18.0 - t * 0.55));
      float waveX = (wNoise - 0.5) * (0.045 + depth * 0.085) + rip * 0.03;

      // Reflected sky gradient + moonlit specular path across water ripples
      col = mix(skyLow * 0.62, vec3(0.022, 0.020, 0.052), smoothstep(0.0, 0.88, depth));

      float moonRefX = abs((uv.x + waveX) - moonPos.x) * aspect;
      float shimmerWidth = 0.025 + depth * 0.14;
      float shimmer = exp(-pow(moonRefX / shimmerWidth, 2.0))
                    * (0.55 + 0.65 * sin(depth * 75.0 - t * 3.8 + wNoise * 9.0));
      col += mix(vec3(1.0, 0.84, 0.90), blossomTint, 0.32) * max(shimmer, 0.0) * (0.62 - depth * 0.28);

      // Warm shoreline lantern reflection shimmer
      float lanRef = exp(-depth * 7.5) * (0.4 + 0.6 * vnoise(vec2(uv.x * 16.0 + waveX * 14.0, t * 0.4)));
      col += vec3(0.98, 0.52, 0.32) * lanRef * 0.18;
    }

    // Soft atmospheric valley mist at waterline
    float waterMist = exp(-pow((uv.y - horizon) * 18.0, 2.0));
    col += mix(blossomTint, vec3(0.75, 0.68, 0.95), 0.5) * waterMist * 0.22;

    // Soft depth-of-field drifting sakura petal bokeh (no crisp geometric circles)
    for (int i = 0; i < 14; i++) {
      float fi = float(i);
      vec2 rnd = hash22(vec2(fi * 5.13, fi * 2.71 + 4.0));
      float px = fract(rnd.x + t * (0.07 + rnd.y * 0.06) + sin(t * 0.8 + fi) * 0.03);
      float py = fract(rnd.y - t * (0.05 + rnd.x * 0.04));
      vec2 d = (uv - vec2(px, py)) * vec2(aspect, 1.0);
      d = rot2(t * 0.9 + fi * 1.7) * d;
      // Soft elliptical petal silhouette with creamy bokeh feathering
      float petalDist = length(vec2(d.x * 0.72, d.y * 1.45));
      float size = mix(0.010, 0.028, fract(fi * 0.37));
      float petal = smoothstep(size, size * 0.15, petalDist);
      col += blossomTint * petal * mix(0.28, 0.58, fract(fi * 0.61));
    }

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 8. Saturnian Rings — Raymarched atmospheric gas giant with shadowed Cassini ice rings
const SHADER_RINGED_PLANET = `
  ${GLSL_COMMON}

  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.1;
    vec2 m = (u_mouse - 0.5) * 0.15;
    float t = u_time * 0.25;

    // Deep space background with soft orbital nebula & crisp stars
    vec3 col = vec3(0.008, 0.009, 0.018);
    float neb = fbm4(p * 1.15 + vec2(t * 0.03, -t * 0.02));
    vec3 nebCol = mix(vec3(0.14, 0.09, 0.28), u_accent * 0.28, u_tint * 0.65);
    col += nebCol * pow(neb, 2.3) * 0.45;
    float st = starLayer(p, 28.0, 0.960, u_time) + starLayer(p + 3.4, 58.0, 0.976, u_time * 0.8) * 0.6;
    col += vec3(0.90, 0.93, 1.0) * st;

    // Ray setup looking at tilted planet + ring system
    vec3 ro = vec3(m.x * 0.6, 0.22 - m.y * 0.4, 3.25);
    vec3 rd = normalize(vec3(p.x - 0.06, p.y + 0.02, -1.85));

    // Rotate ray into planet-axial space (cinematic 24-degree axial tilt)
    mat2 tilt = rot2(0.36);
    vec3 pro = ro; pro.xy = tilt * pro.xy;
    vec3 prd = rd; prd.xy = tilt * prd.xy;

    vec3 L = normalize(vec3(0.76, 0.34, 0.55));
    L.xy = tilt * L.xy;

    float R = 0.68;

    // Ray-Sphere intersection for the gas giant
    float b = dot(pro, prd);
    float c = dot(pro, pro) - R * R;
    float disc = b * b - c;
    float tPlanet = 1e6;
    bool hitPlanet = false;
    if (disc > 0.0) {
      tPlanet = -b - sqrt(disc);
      if (tPlanet > 0.0) hitPlanet = true;
    }

    // Ray-Plane intersection for the equatorial ice rings (y = 0)
    float tRing = -pro.y / (abs(prd.y) < 0.0001 ? 0.0001 : prd.y);
    bool hitRing = false;
    vec3 ringPos = vec3(0.0);
    float ringR = 0.0;
    if (tRing > 0.0) {
      ringPos = pro + prd * tRing;
      ringR = length(ringPos.xz);
      if (ringR > R * 1.24 && ringR < R * 2.52) hitRing = true;
    }

    // Helper: evaluate ring color & opacity (with Cassini Division & planetary shadow)
    vec3 ringCol = vec3(0.0);
    float ringAlpha = 0.0;
    if (hitRing) {
      float normR = (ringR - R * 1.24) / (R * 1.28);
      float bands = 0.55 + 0.45 * sin(normR * 52.0) * sin(normR * 19.0 + 1.1);
      float micro = vnoise(vec2(normR * 85.0, atan(ringPos.z, ringPos.x) * 4.0 + t * 0.25));
      // Cassini Division gap around 0.62
      float cassini = 1.0 - smoothstep(0.055, 0.012, abs(normR - 0.62));
      float edgeFade = smoothstep(0.0, 0.08, normR) * smoothstep(1.0, 0.88, normR);

      // Cast real spherical shadow from the planet onto the rings
      float sb = dot(ringPos, L);
      float sc = dot(ringPos, ringPos) - R * R;
      float sDisc = sb * sb - sc;
      float inShadow = (sDisc > 0.0 && sb < 0.0) ? smoothstep(0.0, 0.08, sqrt(sDisc)) : 0.0;
      float ringLight = mix(1.0, 0.09, inShadow);

      vec3 iceWarm = mix(vec3(0.86, 0.80, 0.76), mix(u_accent, vec3(0.92, 0.88, 1.0), 0.55), u_tint * 0.55);
      vec3 iceCool = mix(vec3(0.54, 0.48, 0.78), u_accent, u_tint * 0.6);
      ringCol = mix(iceCool, iceWarm, bands * 0.7 + micro * 0.3) * ringLight * 1.08;
      ringAlpha = clamp((0.35 + 0.52 * bands * (0.7 + 0.3 * micro)) * cassini * edgeFade, 0.0, 0.92);
    }

    // Helper: evaluate planet surface (zonal cloud bands, limb darkening, ring shadow)
    vec3 planetCol = vec3(0.0);
    if (hitPlanet) {
      vec3 pos = pro + prd * tPlanet;
      vec3 N = normalize(pos);
      float lat = N.y;
      float lon = atan(N.z, N.x) + t * 0.14;
      float turb = fbm4(vec2(lon * 2.5, lat * 9.0)) * 0.08;
      float band = sin((lat + turb) * 18.0) * 0.5 + 0.5;
      float band2 = fbm4(vec2(lon * 3.8 + t * 0.08, lat * 14.0));

      vec3 gasA = mix(vec3(0.68, 0.58, 0.86), mix(u_accent, vec3(0.85, 0.80, 0.96), 0.45), u_tint * 0.5);
      vec3 gasB = mix(vec3(0.28, 0.22, 0.46), u_accent * 0.45, u_tint * 0.5);
      vec3 gasC = vec3(0.88, 0.82, 0.74);
      vec3 albedo = mix(gasB, gasA, band * 0.68 + band2 * 0.32);
      albedo = mix(albedo, gasC, smoothstep(0.55, 0.92, band * band2) * 0.42);

      // Soft ring shadow cast onto planet equatorial belt
      float shadowRayT = -pos.y / (abs(L.y) < 0.0001 ? 0.0001 : L.y);
      float rShadow = 1.0;
      if (shadowRayT > 0.0) {
        float sr = length((pos + L * shadowRayT).xz);
        if (sr > R * 1.24 && sr < R * 2.52) rShadow = 0.58;
      }

      float diff = smoothstep(-0.08, 0.92, dot(N, L)) * rShadow;
      float rim = pow(1.0 - max(dot(N, -prd), 0.0), 3.4) * smoothstep(-0.25, 0.65, dot(N, L));
      vec3 atmosCol = mix(vec3(0.58, 0.66, 1.0), u_accent * 1.1, u_tint * 0.55);

      planetCol = albedo * (0.045 + diff * 0.98) + atmosCol * rim * 0.62;
    }

    // Composite back-to-front correctly based on ray depth
    if (hitRing && hitPlanet) {
      if (tRing < tPlanet) {
        col = mix(planetCol, ringCol, ringAlpha);
      } else {
        col = planetCol;
      }
    } else if (hitPlanet) {
      col = planetCol;
    } else if (hitRing) {
      col = mix(col, ringCol, ringAlpha);
    }

    // Subtle atmospheric outer halo around planet
    float glowD = length(p - vec2(0.06, -0.02));
    col += mix(vec3(0.32, 0.26, 0.68), u_accent * 0.65, u_tint * 0.55) * exp(-glowD * 2.8) * 0.14;

    col = acesTone(col);
    gl_FragColor = vec4(applyDither(col, gl_FragCoord.xy), 1.0);
  }
`;

// 9. Starlit Campfire — Volumetric Milky Way sky, misty pine ridges, warm firelight glow & rising embers
const SHADER_STARLIT_CAMPFIRE = `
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
const SHADER_TOPO_WAVES = `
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
const SHADER_SYNTHWAVE_HIGHWAY = `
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

const AMBIENT_AURORA_FRAG = `
  ${GLSL_COMMON}
  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float t = u_time * 0.34;

    vec3 c1 = u_accent;
    vec3 c2 = mix(vec3(0.14, 0.86, 0.78), u_accent.gbr, 0.35);
    vec3 accum = vec3(0.0);
    float alpha = 0.0;

    for (int i = 0; i < 6; i++) {
      float fi = float(i) / 6.0;
      float wave = sin(p.x * (2.2 + fi * 1.4) + t * (0.7 + fi * 0.25) + fi * 2.0) * 0.14
                 + sin(p.x * 4.5 - t * 0.5 + fi) * 0.05;
      float band = exp(-abs(p.y - 0.12 + fi * 0.08 - wave) * (6.5 + fi * 3.0));
      float rays = smoothstep(0.25, 0.88, fbm4(vec2(p.x * 5.2 + t * 0.22, fi * 2.5)));
      float v = band * rays * (0.24 - fi * 0.025);
      accum += mix(c1, c2, fi) * v;
      alpha += v;
    }

    float a = clamp(alpha * u_intensity * 0.92, 0.0, 0.75);
    gl_FragColor = vec4(clamp(accum * u_intensity, 0.0, a), a);
  }
`;

const AMBIENT_RAIN_FRAG = `
  ${GLSL_COMMON}
  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    float t = u_time * 1.35;

    float acc = 0.0;
    for (int layer = 0; layer < 2; layer++) {
      float fl = float(layer);
      vec2 g = vec2((uv.x * aspect + uv.y * 0.12) * (28.0 + fl * 18.0), uv.y * (4.5 + fl * 2.5));
      float colId = floor(g.x);
      float colRnd = hash12(vec2(colId, fl * 7.3));
      g.y += t * (1.25 + colRnd * 1.15) + colRnd * 12.0;

      vec2 id = floor(g);
      vec2 f = fract(g);
      float dropRnd = hash12(id + fl * 19.1);
      if (dropRnd > 0.42) {
        float xDist = abs(f.x - 0.5 - (dropRnd - 0.5) * 0.35);
        float streak = smoothstep(0.085, 0.01, xDist) * smoothstep(0.0, 0.72, f.y) * smoothstep(1.0, 0.75, f.y);
        acc += streak * (0.38 - fl * 0.12);
      }
    }

    vec3 col = mix(vec3(0.76, 0.86, 1.0), u_accent * 0.75 + vec3(0.45), 0.32);
    float a = clamp(acc * u_intensity * 0.65, 0.0, 0.55);
    gl_FragColor = vec4(col * a, a);
  }
`;

const AMBIENT_BOKEH_FRAG = `
  ${GLSL_COMMON}
  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float t = u_time * 0.24;

    vec3 c1 = u_accent;
    vec3 c2 = mix(vec3(0.32, 0.78, 0.98), u_accent.brg, 0.4);
    vec3 accum = vec3(0.0);
    float alpha = 0.0;

    for (int i = 0; i < 14; i++) {
      float fi = float(i);
      vec2 rnd = hash22(vec2(fi * 4.71, fi * 8.13));
      vec2 pos = vec2(
        fract(rnd.x + t * (0.025 + rnd.y * 0.03) + sin(t + fi) * 0.02) - 0.5,
        fract(rnd.y - t * (0.02 + rnd.x * 0.025)) - 0.5
      ) * vec2(aspect * 1.15, 1.15);
      float rad = mix(0.045, 0.145, fract(rnd.x * 9.3));
      float d = length(p - pos);
      float disc = smoothstep(rad, rad * 0.62, d);
      float rim = smoothstep(rad * 0.55, rad * 0.92, d) * disc;
      float pulse = 0.65 + 0.35 * sin(t * 1.6 + fi * 2.1);
      float v = (disc * 0.15 + rim * 0.12) * pulse;
      accum += mix(c1, c2, fract(fi * 0.37)) * v;
      alpha += v;
    }

    float a = clamp(alpha * u_intensity * 0.85, 0.0, 0.62);
    gl_FragColor = vec4(clamp(accum * u_intensity, 0.0, a), a);
  }
`;

const AMBIENT_CYBER_HORIZON_FRAG = `
  ${GLSL_COMMON}
  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    float t = u_time * 0.55;
    float horizon = 0.48;

    float horGlow = exp(-abs(uv.y - horizon) * 38.0) * 0.36;
    float gridVal = 0.0;
    if (uv.y < horizon) {
      float dy = max(horizon - uv.y, 0.004);
      float z = 0.22 / dy;
      float gx = (uv.x - 0.5) * aspect * z * 1.6;
      float gz = z + t * 1.4;
      vec2 grid = abs(fract(vec2(gx, gz) - 0.5) - 0.5);
      float lx = 1.0 - smoothstep(0.0, max(0.015, z * 0.011) * 2.2, grid.x);
      float lz = 1.0 - smoothstep(0.0, max(0.018, z * 0.014) * 2.2, grid.y);
      gridVal = max(lx, lz) * exp(-z * 0.13) * 0.52;
    }

    float a = clamp((horGlow + gridVal) * u_intensity, 0.0, 0.68);
    gl_FragColor = vec4(u_accent * a * 1.15, a);
  }
`;

const AMBIENT_MATRIX_FRAG = `
  ${GLSL_COMMON}
  void main() {
    vec2 uv = gl_FragCoord.xy / u_res.xy;
    float aspect = u_res.x / max(u_res.y, 1.0);
    float t = u_time * 0.72;

    vec2 cell = vec2(uv.x * aspect * 46.0, uv.y * 34.0);
    float colId = floor(cell.x);
    float rowId = floor(cell.y);
    vec2 f = fract(cell);

    float speed = 0.65 + hash12(vec2(colId, 1.7)) * 1.15;
    float phase = hash12(vec2(colId, 5.3)) * 18.0;
    float head = fract((uv.y * 1.35 + t * speed * 0.28 + phase));
    float trail = pow(clamp(1.0 - head, 0.0, 1.0), 4.2);
    float lead = smoothstep(0.055, 0.0, head);

    // Subtle crisp procedural segmented glyph silhouette per cell
    float glyphSeed = hash12(vec2(colId, rowId + floor(t * 3.0 * speed)));
    float glyphBox = smoothstep(0.18, 0.26, f.x) * smoothstep(0.82, 0.74, f.x)
                   * smoothstep(0.16, 0.24, f.y) * smoothstep(0.84, 0.76, f.y);
    float glyphBars = step(0.32, hash12(vec2(floor(f.x * 3.0) + colId, floor(f.y * 4.0) + rowId + floor(glyphSeed * 8.0))));
    float glyph = glyphBox * glyphBars;

    vec3 baseCol = mix(vec3(0.14, 0.90, 0.56), u_accent, 0.42);
    vec3 col = mix(baseCol, vec3(0.90, 1.0, 0.96), lead * 0.75);
    float a = clamp((trail * 0.42 + lead * 0.65) * glyph * u_intensity * 0.75, 0.0, 0.62);
    gl_FragColor = vec4(col * a, a);
  }
`;

export const LIVE_SHADERS = {
  'liquid-obsidian':   SHADER_LIQUID_OBSIDIAN,
  'northern-aurora':   SHADER_NORTHERN_AURORA,
  'black-hole':        SHADER_BLACK_HOLE,
  'dynamic-alpine':    SHADER_DYNAMIC_ALPINE,
  'rain-glass':        SHADER_RAIN_GLASS,
  'ocean-caustics':    SHADER_OCEAN_CAUSTICS,
  'sakura-river':      SHADER_SAKURA_RIVER,
  'ringed-planet':     SHADER_RINGED_PLANET,
  'starlit-campfire':  SHADER_STARLIT_CAMPFIRE,
  'topo-waves':        SHADER_TOPO_WAVES,
  'synthwave-highway': SHADER_SYNTHWAVE_HIGHWAY
};

// Seamless legacy alias resolution so no existing user profile breaks
export const LIVE_SCENE_ALIASES = {
  'lofi-city':  'rain-glass',
  'ocean-tide': 'ocean-caustics'
};

export const AMBIENT_SHADERS = {
  'aurora':        AMBIENT_AURORA_FRAG,
  'rain':          AMBIENT_RAIN_FRAG,
  'bokeh':         AMBIENT_BOKEH_FRAG,
  'cyber-horizon': AMBIENT_CYBER_HORIZON_FRAG,
  'matrix':        AMBIENT_MATRIX_FRAG
};

export function resolveLiveSceneId(sceneId) {
  if (!sceneId) return null;
  const mapped = LIVE_SCENE_ALIASES[sceneId] || sceneId;
  return LIVE_SHADERS[mapped] ? mapped : null;
}

export function compileShaderProgram(gl, fragSrc) {
  if (!gl || !fragSrc) return null;
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) return null;

  gl.shaderSource(vs, FULLSCREEN_VERT_SRC);
  gl.compileShader(vs);
  if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
    console.warn('[WallpaperShaders] Vertex shader compile error:', gl.getShaderInfoLog(vs));
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    console.warn('[WallpaperShaders] Fragment shader compile error:', gl.getShaderInfoLog(fs));
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[WallpaperShaders] Program link error:', gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }

  return {
    program: prog,
    locs: {
      pos:       gl.getAttribLocation(prog, 'a_pos'),
      res:       gl.getUniformLocation(prog, 'u_res'),
      time:      gl.getUniformLocation(prog, 'u_time'),
      mouse:     gl.getUniformLocation(prog, 'u_mouse'),
      accent:    gl.getUniformLocation(prog, 'u_accent'),
      tint:      gl.getUniformLocation(prog, 'u_tint'),
      hour:      gl.getUniformLocation(prog, 'u_hour'),
      intensity: gl.getUniformLocation(prog, 'u_intensity'),
      ripples:   gl.getUniformLocation(prog, 'u_ripples'),
      audio:     gl.getUniformLocation(prog, 'u_audio')
    }
  };
}
