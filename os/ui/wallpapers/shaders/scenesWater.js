import { GLSL_COMMON } from './common.js';

export const SHADER_OCEAN_CAUSTICS = `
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
export const SHADER_SAKURA_RIVER = `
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
export const SHADER_RINGED_PLANET = `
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
