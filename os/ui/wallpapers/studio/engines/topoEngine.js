/**
 * @fileoverview Interactive WebGL Topographic Isolines shader engine
 * for VaultOS Wallpaper Studio. Renders 3D normal-lit silk elevation terrain
 * with gradient-normalized anti-aliased major & minor contour lines, mouse
 * light/ripple interaction, music bass reactivity, and 4 topographic styles.
 * @module os/ui/wallpapers/studio/engines/topoEngine
 */

import { hexToRgb } from '../recipe.js';

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;
varying vec2 vUv;

uniform vec2 uRes;
uniform float uTime;
uniform float uIntensity;
uniform float uScale;
uniform float uBass;
uniform float uStyle; // 0=silk, 1=cartography, 2=ridges, 3=liquid
uniform vec2 uPointer;
uniform vec3 uBg;
uniform vec3 uC1; // Major isoline & primary glow
uniform vec3 uC2; // Minor isoline & Fresnel rim
uniform vec3 uC3; // Specular silk highlight & click ripple glow
uniform vec4 uSplats[6];

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm4(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float rippleField(vec2 uv, float aspect) {
  float r = 0.0;
  for (int i = 0; i < 6; i++) {
    vec4 s = uSplats[i];
    if (s.w <= 0.001) continue;
    vec2 d = (uv - s.xy) * vec2(aspect, 1.0);
    float dist = length(d);
    float ring = sin((dist - s.z * 0.42) * 34.0) * exp(-abs(dist - s.z * 0.42) * 9.5) * s.w;
    r += ring;
  }
  return r;
}

float topoHeight(vec2 p, float t, vec2 m, float rip) {
  float warpAmp = (uStyle > 2.5) ? 1.55 : ((uStyle > 1.5) ? 1.25 : 1.12);
  vec2 w = vec2(
    fbm4(p * 0.95 + vec2(t * 0.12, -t * 0.08) + m * 0.25),
    fbm4(p * 0.95 + vec2(-t * 0.09, t * 0.11) + vec2(3.7, 6.2))
  );
  if (uStyle > 2.5) {
    // Liquid contours: second-order domain warp
    w += 0.45 * vec2(
      fbm4(p * 1.35 + w * 1.4 - vec2(t * 0.16, t * 0.09)),
      fbm4(p * 1.35 + w * 1.4 + vec2(t * 0.11, -t * 0.15))
    );
  }
  float h = fbm4(p * 1.15 + w * warpAmp) * (1.30 + uBass * 0.22);
  h += sin(p.x * 1.6 + p.y * 1.1 + t * 0.25) * 0.12;
  if (uStyle > 1.5 && uStyle < 2.5) {
    // Neon Ridges: sharper folded mountain crests
    h = mix(h, 1.0 - abs(h * 1.15 - 0.72), 0.42);
  }
  return h + rip * 0.18;
}

vec3 acesTone(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(uRes.y, 1.0);
  float zoom = 2.35 / max(0.45, uScale);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * zoom;
  vec2 m = (uPointer - 0.5) * 0.38;
  float t = uTime * 0.52;
  float rip = rippleField(uv, aspect);

  float eps = 0.008;
  float h0 = topoHeight(p, t, m, rip);
  float hx = topoHeight(p + vec2(eps, 0.0), t, m, rip);
  float hy = topoHeight(p + vec2(0.0, eps), t, m, rip);

  vec2 grad = vec2((hx - h0) / eps, (hy - h0) / eps);
  float gradMag = max(length(grad), 0.08);
  vec3 N = normalize(vec3(-grad.x * 0.45, -grad.y * 0.45, 1.0));

  // Normal-lit silk terrain lighting driven by pointer
  vec3 L = normalize(vec3(0.42 + m.x * 0.9, 0.52 - m.y * 0.8, 0.75));
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 26.0);
  float fresnel = pow(1.0 - max(N.z, 0.0), 2.5);

  vec3 valleyCol = uBg;
  vec3 hillCol = mix(uBg, uC1 * 0.24 + uC2 * 0.16, 0.48);
  vec3 baseCol = mix(valleyCol, hillCol, smoothstep(0.15, 1.05, h0));

  float lightGain = (uStyle > 1.5 && uStyle < 2.5) ? 0.65 : 1.0;
  baseCol += uC1 * diff * 0.12 * uIntensity * lightGain;
  baseCol += mix(uC3, uC1, 0.35) * spec * 0.26 * uIntensity;
  baseCol += uC2 * fresnel * 0.22 * uIntensity;

  // Gradient-normalized anti-aliased major & minor topographic isolines
  float baseFreq = (uStyle > 0.5 && uStyle < 1.5) ? 20.0 : ((uStyle > 1.5 && uStyle < 2.5) ? 11.0 : 14.0);
  float freq = baseFreq * clamp(0.65 + uScale * 0.35, 0.7, 1.55);
  float pxWorld = zoom / max(uRes.y, 1.0);
  float dMajor = abs(fract(h0 * freq + 0.5) - 0.5) / (gradMag * freq * pxWorld);
  float lineWidth = (uStyle > 1.5 && uStyle < 2.5) ? 2.25 : 1.75;
  float majorLine = 1.0 - smoothstep(0.58, lineWidth, dMajor);

  float freqSub = freq * 2.0;
  float dMinor = abs(fract(h0 * freqSub + 0.5) - 0.5) / (gradMag * freqSub * pxWorld);
  float minorWeight = (uStyle > 0.5 && uStyle < 1.5) ? 0.48 : 0.32;
  float minorLine = (1.0 - smoothstep(0.50, 1.50, dMinor)) * minorWeight;

  vec3 contourCol = mix(uC2, uC1, smoothstep(0.24, 0.95, h0));
  float contourGain = (0.55 + 0.45 * diff + uBass * 0.45) * uIntensity;
  vec3 col = baseCol + contourCol * (majorLine * contourGain + minorLine * 0.34 * uIntensity);

  // Soft elevation glow along high ridges + click ripple highlight
  float ridgeGlow = smoothstep(0.72, 1.18, h0) * (0.16 + uBass * 0.24) * uIntensity;
  col += uC1 * ridgeGlow;
  col += uC3 * abs(rip) * 0.45 * uIntensity;

  col = acesTone(col);
  // Subtle micro-dither to prevent dark gradient banding
  float dither = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col + dither, 1.0);
}
`;

const STYLE_MAP = {
  silk: 0,
  cartography: 1,
  ridges: 2,
  liquid: 3,
};

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function createTopoEngine(hostEl) {
  const canvas = document.createElement('canvas');
  canvas.className = 'w-full h-full block';
  hostEl.appendChild(canvas);

  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: true,
  });

  if (!gl) {
    return {
      resize() {},
      step() {},
      destroy() { canvas.remove(); },
    };
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = vs && fs ? gl.createProgram() : null;
  if (!prog) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return {
      resize() {},
      step() {},
      destroy() {
        try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
        canvas.remove();
      },
    };
  }

  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return {
      resize() {},
      step() {},
      destroy() {
        try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
        canvas.remove();
      },
    };
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const loc = {
    aPos: gl.getAttribLocation(prog, 'aPos'),
    uRes: gl.getUniformLocation(prog, 'uRes'),
    uTime: gl.getUniformLocation(prog, 'uTime'),
    uIntensity: gl.getUniformLocation(prog, 'uIntensity'),
    uScale: gl.getUniformLocation(prog, 'uScale'),
    uBass: gl.getUniformLocation(prog, 'uBass'),
    uStyle: gl.getUniformLocation(prog, 'uStyle'),
    uPointer: gl.getUniformLocation(prog, 'uPointer'),
    uBg: gl.getUniformLocation(prog, 'uBg'),
    uC1: gl.getUniformLocation(prog, 'uC1'),
    uC2: gl.getUniformLocation(prog, 'uC2'),
    uC3: gl.getUniformLocation(prog, 'uC3'),
    uSplats: gl.getUniformLocation(prog, 'uSplats'),
  };

  let t = 0;
  let px = 0.5;
  let py = 0.5;
  let sx = 0.5;
  let sy = 0.5;
  const splats = [];
  const splatBuf = new Float32Array(24);

  const toNormRgb = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return [r / 255, g / 255, b / 255];
  };

  return {
    resize(width, height, dpr) {
      const scale = Math.min(1.75, Math.max(0.5, dpr));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    onPointerMove(nx, ny) {
      px = nx;
      py = 1 - ny;
    },

    onPointerDown(nx, ny) {
      splats.push({ x: nx, y: 1 - ny, age: 0, strength: 1.0 });
      if (splats.length > 6) splats.shift();
    },

    step(dt, recipe, audio) {
      const bass = recipe.audio.enabled && audio?.active ? audio.bass * recipe.audio.sensitivity : 0;
      t += dt * recipe.motion.speed * (1 + bass * 0.75);
      sx += (px - sx) * Math.min(1, dt * 4.5);
      sy += (py - sy) * Math.min(1, dt * 4.5);

      if (bass > 0.36 && audio?.beatHit && splats.length < 6) {
        splats.push({ x: 0.25 + Math.random() * 0.5, y: 0.25 + Math.random() * 0.5, age: 0, strength: 0.65 });
      }

      splatBuf.fill(0);
      for (let i = splats.length - 1; i >= 0; i--) {
        splats[i].age += dt * 1.1;
        splats[i].strength = Math.max(0, 1 - splats[i].age * 0.68);
        if (splats[i].strength <= 0.01) splats.splice(i, 1);
      }
      for (let i = 0; i < splats.length && i < 6; i++) {
        splatBuf[i * 4] = splats[i].x;
        splatBuf[i * 4 + 1] = splats[i].y;
        splatBuf[i * 4 + 2] = splats[i].age;
        splatBuf[i * 4 + 3] = splats[i].strength;
      }

      const bg = toNormRgb(recipe.colors.bg);
      const c1 = toNormRgb(recipe.colors.c1);
      const c2 = toNormRgb(recipe.colors.c2);
      const c3 = toNormRgb(recipe.colors.c3);
      const styleIdx = STYLE_MAP[recipe.topoStyle] ?? 0;

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      gl.uniform1f(loc.uTime, t);
      gl.uniform1f(loc.uIntensity, recipe.motion.intensity);
      gl.uniform1f(loc.uScale, recipe.motion.scale);
      gl.uniform1f(loc.uBass, bass);
      gl.uniform1f(loc.uStyle, styleIdx);
      gl.uniform2f(loc.uPointer, sx, sy);
      gl.uniform3f(loc.uBg, bg[0], bg[1], bg[2]);
      gl.uniform3f(loc.uC1, c1[0], c1[1], c1[2]);
      gl.uniform3f(loc.uC2, c2[0], c2[1], c2[2]);
      gl.uniform3f(loc.uC3, c3[0], c3[1], c3[2]);
      gl.uniform4fv(loc.uSplats, splatBuf);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },

    destroy() {
      try {
        gl.deleteBuffer(buf);
        gl.deleteProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {}
      canvas.remove();
    },
  };
}
