// Shader de noche: un quad a pantalla completa que oscurece con el tinte del cielo y abre círculos de luz con
// caída en bandas (pixel art) y un halo cálido. Sin lógica: tinte y luces llegan ya calculados (sky.ts, night-lights.ts).
import type * as Phaser from 'phaser';
import { SHADER_LIGHTS } from '../night-lights';

/** Bandas de la caída de la luz: pocas para que se lea como pixel art. */
const BANDS = 4;

export const NIGHT_FRAG = `
precision mediump float;
#define LIGHTS ${SHADER_LIGHTS}
uniform vec2 uResolution;
uniform vec2 uScroll;
uniform float uZoom;
uniform vec3 uTint;
uniform float uAlpha;
uniform vec4 uLights[LIGHTS];
const vec3 WARM = vec3(1.0, 0.62, 0.28);
const float BANDS = ${BANDS.toFixed(1)};

void main() {
  vec2 screen = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uZoom;
  vec2 world = floor(uScroll + screen);
  float lit = 0.0;
  for (int i = 0; i < LIGHTS; i++) {
    vec4 l = uLights[i];
    if (l.z <= 0.0) continue;
    float k = 1.0 - clamp(distance(world, l.xy) / l.z, 0.0, 1.0);
    lit = max(lit, ceil(k * l.w * BANDS) / BANDS);
  }
  lit = clamp(lit, 0.0, 1.0);
  float dark = uAlpha * (1.0 - lit);
  float glow = lit * uAlpha * 0.5;
  float a = max(dark, glow);
  vec3 c = a > 0.0 ? mix(uTint, WARM, glow / a) : uTint;
  gl_FragColor = vec4(c * a, a);
}
`;

type SetUniform = (name: string, value: number | number[] | Float32Array) => void;

export type NightUniforms = {
  tint: number;
  alpha: number;
  readonly lights: Float32Array;
};

/** Crea el quad fijo a la cámara. Lee `u` en cada render: quien lo actualiza es weather-view. */
export function createNightShader(
  scene: Phaser.Scene,
  width: number,
  height: number,
  u: NightUniforms,
): Phaser.GameObjects.Shader {
  // Arrays reutilizados: setupUniforms corre en cada render.
  const tint = [0, 0, 0];
  const res = [0, 0];
  const scroll = [0, 0];
  const setup = (setUniform: SetUniform, ctx: Phaser.Renderer.WebGL.DrawingContext): void => {
    const cam = ctx.camera;
    if (cam === null) return;
    tint[0] = ((u.tint >> 16) & 0xff) / 255;
    tint[1] = ((u.tint >> 8) & 0xff) / 255;
    tint[2] = (u.tint & 0xff) / 255;
    res[0] = ctx.width;
    res[1] = ctx.height;
    scroll[0] = cam.worldView.x;
    scroll[1] = cam.worldView.y;
    setUniform('uResolution', res);
    setUniform('uScroll', scroll);
    setUniform('uZoom', cam.zoom);
    setUniform('uTint', tint);
    setUniform('uAlpha', u.alpha);
    setUniform('uLights[0]', u.lights);
  };
  return scene.add
    .shader({ name: 'barbecho-night', fragmentSource: NIGHT_FRAG, setupUniforms: setup }, 0, 0, width, height)
    .setOrigin(0)
    .setScrollFactor(0);
}
