// The globe beside the headline, as numbers: a ground of commits, the four
// workflows in one belt around it, and in each a run that goes from step to step.
import type { Flow } from '@/content/picture'

const TAU = 2 * Math.PI

/** It is seen a little from above, turned, and from not far away. */
export const PITCH = 0.42
export const ROLL = -0.2
export const NEAR = 0.3

/** All of these are in radians, which on the globe are also parts of its radius:
 *  half of a step, from row to row, and how far up the belt is. */
export const HALF = 0.054
const DOWN = 0.29
const BELT = -0.37
/** From one workflow to the next, in columns. */
const GAP = 1.55

/** A place on the globe: how far around, and how far down. */
export type Place = [around: number, down: number]

export interface Step {
  name: string
  kind: Flow['steps'][number]['kind']
  /** Which workflow it is in, and at which stop of its run: each column is one. */
  flow: number
  stop: number
  at: Place
  /** The names stand around the workflow: of an upper step (-1) above it, else below. */
  side: number
  /** How far its name moves to the right, for a wire that comes from the same side. */
  lean: number
  /** The last one, which waits for a person. */
  waits: boolean
  /** The run does not come here: the workflow decided for the other one. */
  spare: boolean
}

/** The way from a step to one of the next stop. */
interface Wire {
  flow: number
  stop: number
  spare: boolean
  line: Place[]
  /** How much of the way lies behind each of its points: the light goes evenly, also around a corner. */
  share: number[]
}

interface Belt {
  /** For each workflow, the seconds of work at each of its stops. */
  work: number[][]
  steps: Step[]
  wires: Wire[]
}

/** The same angle, from -π to π. */
export const short = (angle: number) => (((angle % TAU) + 1.5 * TAU) % TAU) - TAU / 2

/** Along the lines of the globe, with a round corner at each turn. */
function wire([x1, y1]: Place, [x2, y2]: Place) {
  const mid = (x1 + x2) / 2
  const r = Math.min(0.04, Math.abs(y2 - y1) / 2)
  const way = Math.sign(y2 - y1)
  const line: Place[] = []
  const go = (from: Place, to: Place, points: number) => {
    for (let i = 0; i < points; i++) line.push([from[0] + ((to[0] - from[0]) * i) / points, from[1] + ((to[1] - from[1]) * i) / points])
  }
  const bend = (from: Place, at: Place, to: Place) => {
    for (let i = 0; i < 6; i++) {
      const t = i / 6
      line.push([0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * at[k] + t ** 2 * to[k]) as Place)
    }
  }
  if (!r) go([x1, y1], [x2, y2], 18)
  else {
    go([x1, y1], [mid - r, y1], 7)
    bend([mid - r, y1], [mid, y1], [mid, y1 + r * way])
    go([mid, y1 + r * way], [mid, y2 - r * way], 8)
    bend([mid, y2 - r * way], [mid, y2], [mid + r, y2])
    go([mid + r, y2], [x2, y2], 7)
  }
  line.push([x2, y2])
  let long = 0
  const share = line.map(([x, y], i) => (long += i && Math.hypot((x - line[i - 1][0]) * Math.cos(y), y - line[i - 1][1])))
  return { line, share: share.map((n) => n / long) }
}

/** The workflows one after the other. Behind the last one comes the first. */
export function belt(flows: Flow[]): Belt {
  const long = flows.map(({ steps }) => Math.max(...steps.map(({ column }) => column)) + 1)
  const across = TAU / long.reduce((sum, columns) => sum + columns - 1 + GAP, 0)
  const all: Belt = { work: [], steps: [], wires: [] }
  let around = 0
  flows.forEach(({ steps, wires }, flow) => {
    const last = long[flow] - 1
    const own = steps.map(({ name, kind, column, row }, i): Step => {
      const lean = wires.some(([from, to]) => to === i && (steps[from].row - row) * row > 0) ? 0.024 : 0
      // Two last steps are two ways to end. The recorded runs took the upper one.
      const spare = column === last && row > 0
      return { name, kind, flow, stop: column, at: [around + column * across, BELT + row * DOWN], side: Math.sign(row), lean, waits: column === last && !spare, spare }
    })
    all.work.push(Array.from({ length: last + 1 }, (_, stop) => (stop === last ? 0 : own.some((step) => step.stop === stop && step.kind === 'ai') ? 0.74 : 0.32)))
    all.steps.push(...own)
    all.wires.push(...wires.map(([from, to]) => ({ flow, stop: own[from].stop, spare: own[to].spare, ...wire(own[from].at, own[to].at) })))
    around += (last + GAP) * across
  })
  // The way that was taken lies over the other one.
  all.wires.sort((a, b) => +b.spare - +a.spare)
  return all
}

/** The numbers that WebGL gets for each sign (lib/signs.ts). */
export const SIGN = 8

/** The commits, line under line, as many as go around. They leave room for the
 *  belt, in whole words. On a small globe they are larger, and fewer. */
export function ground(commits: string, { steps, wires }: Belt, small: boolean) {
  const signs = [...new Set(commits)].filter((sign) => sign !== ' ')
  const tall = small ? 0.0345 : 0.0275
  const row = DOWN / (small ? 4 : 6) // so that the rows of the belt are lines too
  let seed = 7
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Some commits are bright, and most are not.
  const bright = [1, 0.42, 0.62, 0.3, 0.8, 0.36, 0.5]
  const lines = commits.split('  ').map((line, i) => ({ line: `${line}    `, tone: bright[i % bright.length] }))
  const list: number[] = []
  let commit = 0
  let next = 0

  for (let j = Math.ceil((0.09 - TAU / 4 - BELT) / row); BELT + j * row < TAU / 4 - 0.09; j++) {
    const down = BELT + j * row
    const flat = Math.cos(down)
    const count = Math.floor((TAU * flat) / (tall * 0.6))
    const shift = chance() * TAU
    const taken = steps.filter(({ at }) => Math.abs(down - at[1]) < HALF + 0.105)
    // When the light comes by there: at this stop of the run, and in hundreds which run it is.
    const beside = wires.flatMap(({ line, share, flow, stop }) => line.flatMap(([x, y], i) => (Math.abs(down - y) < 0.12 ? [{ x, y, when: 100 * flow + stop + share[i] }] : [])))
    if (next) [commit, next] = [(commit + 1) % lines.length, 0]
    const written = Array.from({ length: count }, (_, i) => {
      const { line, tone } = lines[commit]
      const sign = line[next]
      // Its hash, then what kind of change it is, the message, and room for the next one.
      const part = next < 7 ? 1 : next < line.indexOf(':') ? 2 : next < line.length - 4 ? 0 : 3
      if (++next === line.length) {
        next = 0
        commit = (commit + 1 + Math.floor(chance() * 3)) % lines.length
      }
      const around = shift + (i / count) * TAU
      let far = 9
      let when = 0
      for (const point of beside) {
        const off = Math.hypot(short(around - point.x) * flat, down - point.y)
        if (off < far) [far, when] = [off, point.when]
      }
      const shut =
        far < 0.021 ||
        taken.some(({ name, at, side, waits }) => {
          const x = Math.abs(short(around - at[0])) * flat
          const y = (down - at[1]) * (side || 1)
          // The step that waits for a person opens to its sides.
          const opens = waits && Math.abs(y) < HALF * 1.75 && x < (small ? 0.225 : 0.185)
          return opens || Math.hypot(x, y) < HALF * 2 || ((side || y > 0) && x < name.length * 0.0105 + 0.02)
        })
      return { sign, tone, part, around, far, when, shut }
    })
    const pieces = (ends: (sign: (typeof written)[number]) => boolean) => {
      const all: (typeof written)[] = [[]]
      for (const sign of written) {
        if (ends(sign)) all.push([])
        else all.at(-1)!.push(sign)
      }
      return all
    }
    // No half words, also where the line meets its start. No hash without its message,
    // and no few words of a message.
    const words = pieces(({ sign }) => sign === ' ').filter((word) => word.length).reverse()
    words.forEach((word, i) => {
      if (!i || word.some(({ shut }) => shut) || (word[0].part && words[i - 1][0].shut)) word.forEach((sign) => (sign.shut = true))
    })
    for (const piece of pieces(({ shut, part }) => shut || part === 3)) if (piece.filter(({ sign }) => sign !== ' ').length < 16) piece.forEach((sign) => (sign.shut = true))
    for (const { sign, tone, part, around, far, when, shut } of written) {
      if (!shut && sign !== ' ') list.push(around, down, signs.indexOf(sign), tone, chance(), far, when, part)
    }
  }
  return { signs, tall, list: new Float32Array(list) }
}

export interface Run {
  /** The stop where it is, or which it leaves. */
  stop: number
  phase: 'work' | 'walk' | 'wait' | 'rest'
  /** Seconds in this phase. */
  past: number
  approved: boolean
}

/** Seconds from a stop to the next one. */
export const WALK = 0.38

/** How many seconds a phase takes. wee waits for a person as long as it takes, and the
 *  picture just long enough to click. What a person approved stays a little longer. */
export const lasts = ({ stop, phase, approved }: Run, work: number[]) => ({ work: work[stop], walk: WALK, wait: 2.8, rest: approved ? 2 : 1 })[phase]

/** A run goes on, whoever looks: to its last step, where it waits, and then from the start again. */
export function go(run: Run, seconds: number, work: number[]) {
  const { stop, phase } = run
  run.past += seconds
  if (run.past < lasts(run, work)) return
  run.past = 0
  if (phase === 'work') run.phase = stop < work.length - 1 ? 'walk' : 'wait'
  if (phase === 'walk') Object.assign(run, { stop: stop + 1, phase: 'work' })
  if (phase === 'wait') run.phase = 'rest'
  // A moment before zero, so that the first step comes on softly too.
  if (phase === 'rest') Object.assign(run, { stop: 0, phase: 'work', past: -0.1, approved: false })
}

/** Seconds since the light of a run came to a stop. Below zero it is still on its way there. */
export function since({ stop, phase, past }: Run, at: number, work: number[]) {
  if (at === stop) return past + { work: 0, walk: work[stop], wait: 0, rest: Infinity }[phase]
  return at < stop ? Infinity : at === stop + 1 && phase === 'walk' ? past - WALK : -Infinity
}
