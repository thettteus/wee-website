// The signs on the ground of the globe. There are eleven thousand, and each has
// its own light, so WebGL draws them.
import { type ground, NEAR, PITCH, ROLL, SIGN } from './globe'

/** What changes from picture to picture. A place is a point on the ground, and
 *  its fourth number is how long ago something began there, or how strong it is. */
export interface Moment {
  size: number[]
  ball: number[]
  radius: number
  /** From 0 to 1: how much the words are those of the dark theme. */
  dark: number
  /** The place under the pointer, and the one where the slowest signs still feel it. */
  hand: number[]
  /** Of the pointer: how far its light spreads, how strong it is, and how loose the text is. */
  spread: number[]
  sun: number[]
  turn: number
  /** From 0 to 1: how much of the globe is there. */
  start: number
  time: number
  /** For each of the four runs: at which stop it is, and how much of its light is left. */
  runs: number[]
  lights: number[]
  /** Up to eight steps where a run is, and as many AI steps, with the part of their work that is done. */
  rings: number[]
  work: number[]
  /** Where a person approved, in each workflow. */
  waves: number[]
}

const CELL = 1.5 // of a sign's height
const number = (value: number) => value.toFixed(5)
const turned = (angle: number) => `mat2(${[Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle)].map(number)})`

const PLACE = `#version 300 es
precision highp float;
layout(location = 0) in vec4 sign; // how far around and down, which one, and how bright its line is
layout(location = 1) in vec4 more; // its own chance, how far the next wire is, when the light is there, and what it is a part of
uniform vec2 size, ball;
uniform float radius, dark, turn, start, time, signs, tall;
uniform vec4 hand, runs, lights, rings[8], work[8], waves[4];
uniform vec3 sun, spread;
out vec2 at;
out vec4 color;

vec3 seen(vec3 v) {
  float s = sin(turn), c = cos(turn);
  v.xz = vec2(v.x * c + v.z * s, v.z * c - v.x * s);
  v.yz = ${turned(-PITCH)} * v.yz;
  v.xy = ${turned(ROLL)} * v.xy;
  return v;
}
float far(vec3 a, vec3 b) { return acos(clamp(dot(a, b), -1., 1.)); }
float chance(float n) { return fract(sin(n) * 43758.5453); }
// From a place to the sign, along its line and across.
vec2 from(vec2 place) {
  vec2 v = sign.xy - place;
  return vec2((mod(v.x + ${number(Math.PI)}, ${number(2 * Math.PI)}) - ${number(Math.PI)}) * cos(sign.y), v.y);
}

void main() {
  // At the start they are a cloud around the globe.
  float home = smoothstep(0., 1., clamp(start * 1.95 - more.x * .6 - (sign.y + 1.57) * .11, 0., 1.));
  float around = sign.x + (1. - home) * (1.1 + more.x), down = sign.y, which = sign.z;

  vec3 up = vec3(sin(around) * cos(down), sin(down), cos(around) * cos(down));
  vec3 east = vec3(cos(around), 0., -sin(around)), south = vec3(-sin(around) * sin(down), cos(down), -cos(around) * sin(down));
  vec3 here = seen(up);
  float front = dot(here, normalize(vec3(0., 0., ${number(1 / NEAR)}) - here));
  float light = smoothstep(-.35, .95, dot(here, sun));
  float ring = 0., lime = 0., veil = 1., sway = (chance(more.x * 53.) - .5) * .07;

  // Where a hand goes over the text it opens, and closes again: the signs of a line move apart, and float a little
  // up or down. The light of the hand spreads along the lines too, in each one as far as it comes.
  vec2 off = from(hand.xy), late = from(mix(hand.xy, hand.zw, more.x));
  vec2 drift = off * vec2(.6, .3) * spread.z * exp(-dot(off, off) * 12.);
  drift.y += sway * spread.z * exp(-dot(late, late) * 9.);
  float line = spread.x * (.25 + .6 * chance(sign.y * 91.)) * exp(-late.y * late.y * 45.);
  float touch = spread.y * (1. - smoothstep(line * .4, line + .001, abs(late.x) + more.x * .12));

  // A ring leaves each step that a run comes to.
  for (int i = 0; i < 8; i++) {
    float off = (far(up, rings[i].xyz) - rings[i].w * .62) / .075;
    ring += exp(-off * off) * smoothstep(0., .15, rings[i].w) * (1. - smoothstep(.2, .7, rings[i].w));
  }
  // An AI step writes: the signs around it float, and each one fades and comes back as another, twice, and then as itself.
  for (int i = 0; i < 8; i++) {
    float done = work[i].w, near = smoothstep(.4, .16, far(up, work[i].xyz)), beat = done * 3. - more.x;
    if (chance(more.x * 37.) < near * .8) {
      if (beat >= 0. && beat < 2.) which = floor(chance(more.x * 91. + floor(beat)) * signs);
      if (abs(beat - 1.) < 1.5) veil = min(veil, smoothstep(0., .8, abs(fract(beat + .5) - .5) * 2.));
    }
    float strong = near * smoothstep(0., .35, done) * (1. - smoothstep(.9, 1.35, done));
    drift.y += sway * strong * .4;
    lime = max(lime, strong * (.55 + .4 * sin(time * 5. + more.x * 40.)));
  }
  // The light of a run stays along its way until the run is over.
  int flow = int(more.z / 100.);
  float ago = runs[flow] - mod(more.z, 100.);
  if (ago > 0.) lime = max(lime, exp(-more.y * more.y * 300.) * (.22 + .7 * exp(-ago * 1.1)) * lights[flow]);
  // What a person approves goes around the whole globe.
  float wave = 0., glow = 0.;
  for (int i = 0; i < 4; i++) {
    float after = waves[i].w - far(up, waves[i].xyz) / 1.9;
    wave = max(wave, exp(-after * after * 90.));
    if (after > 0.) glow = max(glow, exp(-after * 1.5) * .75);
  }
  lime = min(1., max(lime, max(wave, glow)));

  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5;
  float high = 1. + ring * .03 + wave * .075 + (1. - home) * (.5 + more.x * .8);
  vec3 v = seen(up * high + east * drift.x + south * drift.y + (east * corner.x + south * corner.y) * tall * ${number(CELL)} * (1. + wave * .3));
  vec2 p = ball + v.xy * radius / (1. - v.z * ${number(NEAR)});
  gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.);
  at = vec2((which + corner.x + .5) / signs, corner.y + .5);

  float tone = max(sign.w * mix(.24, 1., light) * (more.w > 1.5 ? 1.15 : .88), max(ring * .8, touch * .95));
  // The other side shines through, and more so at the edge. The signs alone make the globe round: it has no outline.
  float behind = .11 + .17 * smoothstep(-.6, 0., front) + .21 * max(wave, glow);
  float strong = mix(behind, max(tone, lime), smoothstep(-.02, .1, front));
  float cloud = (.1 + .5 * sign.w) * smoothstep(0., .18, start) * (.35 + .65 * step(0., front));
  vec3 ink = more.w == 1. ? mix(vec3(.04, .42, .36), vec3(.56, .74, .69), dark) : mix(vec3(.13, .135, .12), vec3(.945, .945, .91), dark);
  color = vec4(mix(ink, mix(vec3(.42, .53, .0), vec3(.93, .98, .396), dark), lime), mix(cloud, strong * veil, home) * smoothstep(1.42, 1.14, length(p - ball) / radius));
}`

const INK = `#version 300 es
precision highp float;
in vec2 at;
in vec4 color;
uniform sampler2D letters;
out vec4 ink;
void main() {
  float alpha = texture(letters, at, -.6).a * color.a;
  ink = vec4(color.rgb * alpha, alpha);
}`

/** Without WebGL there is no text, and the workflows go around alone. */
export function signs(paper: HTMLCanvasElement, { signs, tall, list }: ReturnType<typeof ground>, dpr: number) {
  const gl = paper.getContext('webgl2', { antialias: false })
  if (!gl) return
  const program = gl.createProgram()
  for (const [kind, source] of [[gl.VERTEX_SHADER, PLACE], [gl.FRAGMENT_SHADER, INK]] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)

  gl.bindVertexArray(gl.createVertexArray())
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, list, gl.STATIC_DRAW)
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SIGN * 4, i * 16)
    gl.vertexAttribDivisor(i, 1)
  }

  // Every sign once, to be copied from.
  const cell = 26 * dpr
  const sheet = document.createElement('canvas')
  sheet.width = signs.length * cell
  sheet.height = cell
  const pen = sheet.getContext('2d')!
  pen.font = `500 ${cell / CELL}px ${getComputedStyle(paper).fontFamily}`
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  signs.forEach((sign, i) => pen.fillText(sign, (i + 0.5) * cell, cell / 2))
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)

  const known: Record<string, WebGLUniformLocation | null> = {}
  const uniform = (name: string, value: number | number[]) => {
    const list = [value].flat()
    gl[`uniform${Math.min(4, list.length) as 1 | 2 | 3 | 4}fv`]((known[name] ??= gl.getUniformLocation(program, name)), list)
  }
  uniform('signs', signs.length)
  uniform('tall', tall)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  return (moment: Moment) => {
    gl.viewport(0, 0, paper.width, paper.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const [name, value] of Object.entries(moment)) uniform(name, value)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / SIGN)
  }
}
