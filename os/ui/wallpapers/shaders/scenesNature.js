import { GLSL_COMMON } from './common.js';

export const SHADER_LIQUID_OBSIDIAN = `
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
export const SHADER_NORTHERN_AURORA = `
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
export const SHADER_BLACK_HOLE = `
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
export const SHADER_DYNAMIC_ALPINE = `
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
export const SHADER_RAIN_GLASS = `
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
