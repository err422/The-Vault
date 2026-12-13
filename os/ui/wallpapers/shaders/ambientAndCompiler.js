import { FULLSCREEN_VERT_SRC, GLSL_COMMON } from './common.js';
import {
  SHADER_LIQUID_OBSIDIAN,
  SHADER_NORTHERN_AURORA,
  SHADER_BLACK_HOLE,
  SHADER_DYNAMIC_ALPINE,
  SHADER_RAIN_GLASS,
} from './scenesNature.js';
import {
  SHADER_OCEAN_CAUSTICS,
  SHADER_SAKURA_RIVER,
  SHADER_RINGED_PLANET,
} from './scenesWater.js';
import {
  SHADER_STARLIT_CAMPFIRE,
  SHADER_TOPO_WAVES,
  SHADER_SYNTHWAVE_HIGHWAY,
} from './scenesCosmic.js';

export { FULLSCREEN_VERT_SRC };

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

