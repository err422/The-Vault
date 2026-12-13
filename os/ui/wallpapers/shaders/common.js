export const FULLSCREEN_VERT_SRC = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Shared math, noise, FBM, ACES tonemapping, and anti-banding micro-dither
export const GLSL_COMMON = `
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
