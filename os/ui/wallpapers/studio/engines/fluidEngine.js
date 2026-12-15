/**
 * @fileoverview Interactive WebGL Neon Fluid & Smoke shader engine
 * for VaultOS Wallpaper Studio. Swirls with pointer movement, bursts on click,
 * and blooms on music bass hits.
 * @module os/ui/wallpapers/studio/engines/fluidEngine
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
precision mediump float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uIntensity;
uniform float uScale;
uniform float uBass;
uniform vec2 uPointer;
uniform vec3 uBg;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
  vec2 p = (vUv - 0.5) * aspect * (2.2 / max(0.4, uScale));

  // Mouse swirl distortion
  vec2 m = (uPointer - 0.5) * aspect * (2.2 / max(0.4, uScale));
  vec2 dm = p - m;
  float mDist = length(dm);
  float swirl = exp(-mDist * 2.4) * 1.4;
  float cs = cos(swirl), sn = sin(swirl);
  p = m + mat2(cs, -sn, sn, cs) * dm;

  // Click splat ripples
  float splatGlow = 0.0;
  for (int i = 0; i < 6; i++) {
    vec4 s = uSplats[i];
    if (s.w <= 0.001) continue;
    vec2 sp = (s.xy - 0.5) * aspect * (2.2 / max(0.4, uScale));
    float d = length(p - sp);
    float ring = exp(-pow((d - s.z * 1.4) * 4.5, 2.0)) * s.w;
    splatGlow += ring;
    p += normalize(p - sp + vec2(0.0001)) * ring * 0.14;
  }

  float t = uTime * 0.32;
  vec2 q = vec2(
    fbm(p + vec2(t, t * 0.6)),
    fbm(p + vec2(-t * 0.7, t * 0.5) + vec2(5.2, 1.3))
  );
  vec2 r = vec2(
    fbm(p + 3.2 * q + vec2(1.7, 9.2) + t * 0.45),
    fbm(p + 3.2 * q + vec2(8.3, 2.8) - t * 0.35)
  );
  float f = fbm(p + 2.8 * r);

  vec3 col = uBg;
  col = mix(col, uC1, clamp(f * f * 1.65 * uIntensity, 0.0, 1.0));
  col = mix(col, uC2, clamp(length(q) * 0.92 * uIntensity, 0.0, 1.0));
  col = mix(col, uC3, clamp(r.x * r.y * 1.85 * uIntensity, 0.0, 1.0));

  // Luminous fluid ridge highlights + bass/splat bloom
  float ridge = pow(clamp(f, 0.0, 1.0), 3.0) * (0.45 + uBass * 0.75);
  col += mix(uC2, uC3, r.y) * ridge * uIntensity;
  col += mix(uC1, uC2, 0.5) * splatGlow * 0.85;

  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function createFluidEngine(hostEl) {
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

  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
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
      const scale = Math.min(1.25, dpr * 0.85);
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
      t += dt * recipe.motion.speed * (1 + bass * 0.9);
      sx += (px - sx) * Math.min(1, dt * 4.5);
      sy += (py - sy) * Math.min(1, dt * 4.5);

      if (bass > 0.38 && audio?.beatHit && splats.length < 6) {
        splats.push({ x: 0.25 + Math.random() * 0.5, y: 0.25 + Math.random() * 0.5, age: 0, strength: 0.75 });
      }

      splatBuf.fill(0);
      for (let i = splats.length - 1; i >= 0; i--) {
        splats[i].age += dt * 1.1;
        splats[i].strength = Math.max(0, 1 - splats[i].age * 0.75);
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

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      gl.uniform1f(loc.uTime, t);
      gl.uniform1f(loc.uIntensity, recipe.motion.intensity);
      gl.uniform1f(loc.uScale, recipe.motion.scale);
      gl.uniform1f(loc.uBass, bass);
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
