'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Flow } from '@/content/picture'
import { belt, go, ground, HALF, lasts, NEAR, PITCH, type Place, ROLL, type Run, short, since, type Step, WALK } from '@/lib/globe'
import { signs } from '@/lib/signs'
import { between, dusk, inked, onDusk, type Pair } from '@/lib/theme'
import { AI, Icon, paths } from './Icon'
import s from './Scene.module.css'

/** Each color has two: for the light theme, and for the dark one. */
const LIME: Pair = ['#effb52', '#edfa65']
/** What goes along the light of a run. On paper lime needs an edge, as in the app's charts. */
const EDGE: Pair = ['#769300', '#edfa65']
const WIRES: Pair = ['#a4a698', '#8d8f82']
const PAPER: Pair = ['#ffffff', '#2b2c27']
const RIM: Pair = ['#b4b6a9', '#6f7166']
const IDLE: Pair = ['#52544c', '#d5d6cb']
/** The app's colors for each kind of step: they come on with the light. */
const TILE: Record<string, Pair> = { files: ['#0b8577', '#0f8d7f'], terminal: ['#2b2c28', '#f0f0ea'], ai: ['#22231f', '#edfa65'] }
const INK: Record<string, Pair> = { files: ['#ffffff', '#ffffff'], terminal: ['#ffffff', '#191b10'], ai: ['#effb52', '#191b10'] }
/** A name, and what holds it off the text behind it. */
const NAMES = [['#181916', '#f3f3ee'], ['#f1f1ea', '#181916']]
/** The light comes from the right, from above, and a little from the front. */
const SUN = [0.52, -0.6, 0.6]
/** How far the ground, a wire and a step are from the middle. */
const WIRE = 1.012
const STEP = 1.03
/** It turns by itself, once in 55 seconds, and slower under the pointer: there is something to read, and to click. */
const TURN = -0.115
const SLOW = -0.012
/** How many seconds each run has behind it at the start. The first one is in front, and is about to begin.
 *  The others are chosen so that in front something always changes: no more than two and a half seconds pass without it. */
const START = [-0.6, 4.8, 3.9, 2.8]

const less = '(prefers-reduced-motion: reduce)'
const asked = () => matchMedia(less).matches
const hear = (changed: () => void) => {
  const media = matchMedia(less)
  media.addEventListener('change', changed)
  return () => media.removeEventListener('change', changed)
}

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
/** How much one sees of a step or a wire. It is gone before the edge, where the globe is only text. */
const clear = (front: number) => smooth(0.2, 0.5, front)
const point = ([around, down]: Place) => [Math.sin(around) * Math.cos(down), Math.sin(down), Math.cos(around) * Math.cos(down)]

/** Draws it, and lets it live. The runs and the turning know nothing of each other. */
function globe(stage: HTMLElement, room: HTMLElement, commits: string, flows: Flow[]) {
  const [paper, over] = stage.querySelectorAll('canvas')
  const hand = stage.querySelector<HTMLElement>(`.${s.hand}`)!
  const buttons = [...stage.querySelectorAll('button')]
  const pen = over.getContext('2d')!
  const icons = { files: new Path2D(paths.files), terminal: new Path2D(paths.terminal), ai: new Path2D(AI) }
  const around = belt(flows)
  const { work, steps, wires } = around
  /** The last step of each workflow. */
  const ends = steps.filter(({ waits }) => waits)
  const texts: { [small: string]: ReturnType<typeof ground> } = {}

  const runs = START.map((past, i) => {
    const run: Run = { stop: 0, phase: 'work', past: Math.min(0, past), approved: false }
    for (let t = 0; t < past; t += 0.1) go(run, 0.1, work[i])
    return run
  })
  /** When someone approved it. */
  const waves = runs.map(() => -1e3)
  const now = { time: 0, turn: 0.16, speed: -1.2, held: false }
  const pointer = [-999, -999]
  /** What it does to the text, all of it slowly: the place that follows it, the one that follows later, how far
   *  its light spreads, how strong that is, how much it moved, and how loose the text is from that. */
  const glow = { at: [0, 0], late: [0, 0], far: 0, strong: 0, stir: 0, loose: 0 }
  let ball = { x: 0, y: 0, r: 1 }
  let size = { w: 0, h: 0, dpr: 1 }
  let write: ReturnType<typeof signs>
  let names: { [name: string]: HTMLCanvasElement } = {}
  /** How dark the page is. */
  let dark = 0
  let playing = false
  let shown = true
  let frame = 0
  let last = 0

  /** Where a place is on the paper, and how much it faces us, from -1 to 1. */
  const put = (place: Place, high: number) => {
    const [a, y, b] = point([place[0] + now.turn, place[1]]).map((n) => n * high)
    const v = y * Math.cos(PITCH) + b * Math.sin(PITCH)
    const z = b * Math.cos(PITCH) - y * Math.sin(PITCH)
    const x = a * Math.cos(ROLL) - v * Math.sin(ROLL)
    const w = a * Math.sin(ROLL) + v * Math.cos(ROLL)
    const near = ball.r / (1 - z * NEAR)
    const eye = 1 / NEAR - z
    return { x: ball.x + x * near, y: ball.y + w * near, front: (z * eye - x * x - w * w) / Math.hypot(x, w, eye) }
  }

  /** The light of the pointer goes on by so many seconds. */
  function shine(seconds: number) {
    const part = (rate: number) => 1 - Math.exp(-rate * seconds)
    // The way back of put(): from the paper to the ground.
    const [a, b] = [(pointer[0] - ball.x) / ball.r, (pointer[1] - ball.y) / ball.r]
    const off = a * a + b * b
    const root = 1 - off + off * NEAR ** 2
    const on = root > 0
    if (on) {
      const z = (off * NEAR + Math.sqrt(root)) / (1 + off * NEAR ** 2)
      const [x, w] = [a, b].map((n) => n * (1 - z * NEAR))
      const v = w * Math.cos(ROLL) - x * Math.sin(ROLL)
      const around = Math.atan2(x * Math.cos(ROLL) + w * Math.sin(ROLL), v * Math.sin(PITCH) + z * Math.cos(PITCH)) - now.turn
      const down = Math.asin(v * Math.cos(PITCH) - z * Math.sin(PITCH))
      // It begins where the pointer is, and does not fly there from where it was.
      if (glow.strong < 0.02) Object.assign(glow, { at: [around, down], late: [around, down], far: 0 })
      glow.at = [glow.at[0] + short(around - glow.at[0]) * part(6), glow.at[1] + (down - glow.at[1]) * part(6)]
      glow.late = glow.late.map((n, i) => n + (glow.at[i] - n) * part(2.5))
    }
    glow.far += ((on ? 1 : 1.5) - glow.far) * part(2)
    glow.strong += (+on - glow.strong) * part(3)
    glow.stir *= 1 - part(1.2)
    glow.loose += (glow.stir - glow.loose) * part(2.5)
  }

  function build() {
    const page = stage.parentElement!.getBoundingClientRect()
    const free = room.getBoundingClientRect()
    const from = free.left - page.left
    // It is so large that it goes a little past the side, and on a small window past both.
    const wide = matchMedia('(width >= 68rem)').matches
    const r = wide ? Math.min(page.height * 0.43, (page.width - from) / 1.82) : Math.min(free.height / 2.1, page.width * 0.56)
    const x = wide ? from + 1.05 * r : page.width / 2
    const y = free.top - page.top + free.height / 2 + (wide ? 10 : 0)
    const left = Math.max(0, x - 1.4 * r)
    const top = Math.max(0, y - 1.25 * r)
    const dpr = Math.min(devicePixelRatio, 2)
    size = { w: Math.min(page.width - left, 2.8 * r), h: 2.5 * r, dpr }
    ball = { x: x - left, y: y - top, r }
    Object.assign(stage.style, { left: `${left}px`, top: `${top}px`, width: `${size.w}px`, height: `${size.h}px` })
    for (const [name, value] of Object.entries(ball)) stage.style.setProperty(`--${name}`, `${value}px`)
    for (const canvas of [paper, over]) {
      canvas.width = size.w * dpr
      canvas.height = size.h * dpr
    }
    names = {}
    const small = r < 230
    write = signs(paper, (texts[`${small}`] ??= ground(commits, around, small)), dpr)
  }

  function draw() {
    dark = dusk()
    const { x, y, r } = ball
    const unit = Math.min(1.3, Math.max(0.72, r / 293))
    /** The size of an open button. */
    const large = 0.7 * Math.max(0.9, unit)
    const start = Math.min(1, now.time / 1.5)
    const seen = smooth(0.55, 1, start)
    // How far each run is, and its light, which goes out before it starts again.
    const ways = runs.map(({ stop, phase, past }) => stop + (phase === 'walk' ? smooth(0, WALK, past) : 0))
    const lights = runs.map((run, i) => (run.phase === 'rest' ? smooth(0.1, 0.75, lasts(run, work[i]) - run.past) : 1))
    pen.setTransform(size.dpr, 0, 0, size.dpr, 0, 0)
    pen.clearRect(0, 0, size.w, size.h)
    pen.lineCap = pen.lineJoin = 'round'

    for (const { flow, stop, spare, line, share } of wires) {
      const points = line.map((place) => put(place, WIRE))
      // It is as visible as the farther one of its two steps.
      const alpha = seen * clear(Math.min(points[0].front, points.at(-1)!.front))
      if (!alpha) continue
      /** Draws so much of it, from 0 to 1, and says where that ends. */
      const trace = (to: number, color: string, wide: number, strong: number) => {
        let last = 0
        while (share[last + 1] < to) last++
        const [a, b] = [points[last], points[last + 1]]
        const part = (to - share[last]) / (share[last + 1] - share[last])
        const head = { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part }
        pen.beginPath()
        for (const at of [...points.slice(0, last + 1), head]) pen.lineTo(at.x, at.y)
        pen.globalAlpha = alpha * strong
        pen.strokeStyle = color
        pen.lineWidth = wide * unit
        pen.stroke()
        return head
      }
      trace(1, between(WIRES, dark), 1.75, 0.8)
      const gone = Math.min(1, ways[flow] - stop)
      if (spare || gone <= 0) continue
      // In the dark it shines around itself, and on paper it has an edge.
      trace(gone, between(EDGE, dark), 4.5 + 4.5 * dark, (1 - 0.9 * dark) * lights[flow])
      const head = trace(gone, between(LIME, dark), 2.75, lights[flow])
      if (gone === 1) continue
      const light = pen.createRadialGradient(head.x, head.y, 0, head.x, head.y, 15 * unit)
      light.addColorStop(0, 'rgb(252 255 214)')
      light.addColorStop(0.28, 'rgb(237 250 101 / 0.75)')
      light.addColorStop(1, 'rgb(237 250 101 / 0)')
      // It grows out of one step, and sinks into the next.
      pen.globalAlpha = alpha * smooth(0, 0.25, gone) * (1 - smooth(0.75, 1, gone))
      pen.fillStyle = light
      pen.beginPath()
      pen.arc(head.x, head.y, 15 * unit, 0, 7)
      pen.fill()
    }

    for (const step of steps) {
      const middle = put(step.at, STEP)
      const button = step.waits && buttons[step.flow]
      const { phase, past } = runs[step.flow]
      const was = button && button.hasAttribute('data-open')
      // The step that waits opens and is a button, as long as one can see all of it. It does not begin to with no time left to click.
      const open = playing && step.waits && phase === 'wait' && (was || past < 1.3) && middle.front > 0.5 && Math.min(middle.x, size.w - middle.x) > 70 * large
      if (button && open !== was) button.toggleAttribute('data-open', open)
      if (!clear(middle.front)) continue
      // Flat on the globe: its sides follow the lines there.
      const [far, down] = step.at
      const east = put([far + 0.01 / Math.cos(down), down], STEP)
      const south = put([far, down + 0.01], STEP)
      const flat = [east.x - middle.x, east.y - middle.y, south.x - middle.x, south.y - middle.y].map((n) => n / (0.01 * r))
      pen.save()
      pen.transform(flat[0], flat[1], flat[2], flat[3], middle.x, middle.y)
      drawStep(step, open, lights[step.flow], seen * clear(middle.front))
      pen.restore()
      if (button) button.style.transform = `translate(${middle.x}px, ${middle.y}px) translate(-50%, -50%) matrix(${flat.map((n) => n * large)}, 0, 0)`
    }

    /** Some places for the text, each with its number, and nothing in the rest of the list. */
    const list = (places: [Step, number][], count: number) => [...places.flatMap(([{ at }, value]) => [...point(at), value]), ...Array(4 * count).fill(0)].slice(0, 4 * count)
    const here = steps.filter(({ flow, stop, spare }) => !spare && stop === runs[flow].stop)
    const ago = ({ flow, stop }: Step) => Math.min(9, Math.max(0, since(runs[flow], stop, work[flow])))
    write?.({
      size: [size.w, size.h],
      ball: [x, y],
      radius: r,
      dark: inked(dark),
      hand: [...glow.at, ...glow.late],
      spread: [glow.far, glow.strong, glow.loose],
      sun: SUN,
      turn: now.turn,
      start,
      time: now.time % 1000,
      runs: ways,
      lights,
      rings: list(here.map((step) => [step, ago(step)]), 8),
      work: list(here.filter(({ kind }) => kind === 'ai').map((step) => [step, ago(step) / work[step.flow][step.stop]]), 8),
      waves: list(ends.map((step, i) => [step, now.time - waves[i]]), 4),
    })
  }

  /** A step, as the app draws it, and its name. What changes on it comes and goes softly, and one change begins before the last one ends. */
  function drawStep(step: Step, open: boolean, light: number, alpha: number) {
    const { name, kind, flow, stop, side, lean, waits, spare } = step
    const { phase, past, approved } = runs[flow]
    const half = HALF * ball.r
    const ago = spare ? -Infinity : since(runs[flow], stop, work[flow])
    const came = smooth(-0.1, 0.25, ago)
    const long = work[flow][stop]
    // From 0 to 1: how much a run is at it, and how much of it has its own color.
    const busy = came * (1 - (!waits ? smooth(long, long + 0.35, ago) : phase === 'rest' ? smooth(0, 0.35, past) : 0))
    const on = !waits ? came : approved ? smooth(0, 0.35, past) : 0
    const box = (more: number) => {
      pen.beginPath()
      pen.roundRect(-half - more, -half - more, 2 * (half + more), 2 * (half + more), (kind === 'ai' ? half : half * 0.52) + more)
    }
    pen.strokeStyle = between(EDGE, dark)
    if (busy && !open && phase !== 'rest') {
      const beat = (Math.max(0, ago) % 1.4) / 1.4
      pen.globalAlpha = alpha * busy * 0.6 * smooth(0, 0.3, beat) * (1 - smooth(0.3, 1, beat))
      pen.lineWidth = 1.5
      box(4 + beat * half * 0.9)
      pen.stroke()
    }
    pen.globalAlpha = alpha * on * light
    pen.lineWidth = 1.25
    box(3)
    pen.stroke()
    pen.globalAlpha = alpha
    box(0)
    pen.fillStyle = between(PAPER, dark)
    pen.fill()
    pen.strokeStyle = between(RIM, dark)
    pen.lineWidth = 0.8
    pen.stroke()

    pen.save()
    pen.scale(half / 9.5, half / 9.5)
    pen.translate(-8, -8)
    pen.globalAlpha = alpha
    for (const [ink, fill] of [[between(IDLE, dark), ''], [between(INK[kind], dark), between(TILE[kind], dark)]]) {
      if (fill) {
        // Its color spreads in it from the middle, and leaves it from there.
        pen.beginPath()
        for (const gone of [on, Math.min(on, 1 - light)]) {
          pen.moveTo(8 + 11.5 * gone, 8)
          pen.arc(8, 8, 11.5 * gone, 0, 7)
        }
        pen.clip('evenodd')
        pen.fillStyle = fill
        pen.beginPath()
        pen.roundRect(-1.5, -1.5, 19, 19, kind === 'ai' ? 9.5 : 5)
        pen.fill()
      }
      pen.fillStyle = pen.strokeStyle = ink
      pen.lineWidth = 1.3
      if (kind === 'ai') pen.fill(icons.ai)
      else pen.stroke(icons[kind])
    }
    pen.restore()

    // On a small globe only the step at work has its name.
    for (const [weight, part] of [[500, ball.r < 230 ? 0 : (1 - busy) * (0.5 + 0.22 * on * light)], [600, busy]]) {
      if (!part) continue
      // While the theme changes, one of the two goes and the other comes.
      for (const [theme, there] of [1 - inked(dark), inked(dark)].entries()) {
        if (!there) continue
        const picture = (names[`${theme}${weight}${name}`] ??= written(name, weight, NAMES[theme]))
        const [w, h] = [picture.width / 3, picture.height / 3]
        pen.globalAlpha = alpha ** 3 * part * there
        pen.drawImage(picture, lean * ball.r - w / 2, (side || 1) * (half + Math.max(13, ball.r * 0.046)) - h / 2, w, h)
      }
    }
  }

  /** A name as a picture, three times as large. Text at a new angle in each frame
   *  is slow: with it, a weak computer shows half of the frames. */
  function written(name: string, weight: number, [fillStyle, strokeStyle]: string[]) {
    const picture = document.createElement('canvas')
    const ink = picture.getContext('2d')!
    const tall = Math.max(8.4, ball.r * 0.0295)
    const font = (ink.font = `${weight} ${tall}px ${getComputedStyle(buttons[0]).fontFamily}`)
    picture.width = 3 * (ink.measureText(name).width + 8)
    picture.height = 3 * (tall * 2)
    // Scaled, because the system's font sets large text tighter.
    ink.scale(3, 3)
    Object.assign(ink, { font, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 3.2, strokeStyle, fillStyle })
    ink.strokeText(name, picture.width / 6, tall)
    ink.fillText(name, picture.width / 6, tall)
    return picture
  }

  function pass(seconds: number) {
    now.time += seconds
    shine(seconds)
    // A run waits for the hand that is on its button. Nothing else stops it.
    runs.forEach((run, i) => buttons[i].matches(':hover, :focus') || go(run, seconds, work[i]))
    if (now.held) now.speed *= Math.exp(-14 * seconds)
    else {
      now.speed += ((stage.matches(':hover') ? SLOW : TURN) - now.speed) * (1 - Math.exp(-2.4 * seconds))
      now.turn += now.speed * seconds
    }
  }

  const loop = (time: number) => {
    pass(Math.min(0.05, (time - last) / 1000))
    last = time
    draw()
    frame = requestAnimationFrame(loop)
  }
  const live = () => {
    cancelAnimationFrame(frame)
    if (!playing || !shown) return
    last = performance.now()
    frame = requestAnimationFrame(loop)
  }

  const off = new AbortController()
  const on = <E extends Event>(target: HTMLElement, name: string, does: (event: E) => void) => target.addEventListener(name, does as EventListener, { signal: off.signal })
  /** Where the pointer is now. Says how far it went to the side. */
  const follow = ({ clientX, clientY }: PointerEvent) => {
    const at = stage.getBoundingClientRect()
    const [x, y] = pointer
    pointer[0] = clientX - at.left
    pointer[1] = clientY - at.top
    // A hand that holds the globe does not stir the text, and one that just came has not moved yet.
    if (x > -999 && !now.held) glow.stir = Math.min(1, glow.stir + Math.hypot(pointer[0] - x, pointer[1] - y) / 900)
    return pointer[0] - x
  }
  /** While it stands still only the hand changes the picture, and at once. */
  const rest = () => {
    if (playing) return
    shine(9)
    draw()
  }
  on(hand, 'pointermove', (event: PointerEvent) => {
    // The ground in front is nearer than the middle of the globe, so it takes a smaller turn to stay under the hand.
    const by = follow(event) / (1.37 * ball.r)
    // A menu that opens under the hand hides that it let go.
    now.held &&= event.buttons > 0
    if (now.held) {
      now.turn += by
      now.speed = playing ? by * 60 : 0
    }
    rest()
  })
  on(hand, 'pointerdown', (event: PointerEvent) => {
    follow(event)
    now.held = true
    hand.setPointerCapture(event.pointerId)
  })
  on(hand, 'pointerleave', () => {
    pointer[0] = -999
    rest()
  })
  for (const name of ['pointerup', 'pointercancel']) on(hand, name, () => (now.held = false))
  buttons.forEach((button, i) => {
    button.setAttribute('aria-label', `Approve ${ends[i].name}`)
    on(button, 'click', () => {
      if (runs[i].phase !== 'wait') return
      Object.assign(runs[i], { phase: 'rest', past: 0, approved: true })
      waves[i] = now.time
    })
  })
  on(paper, 'webglcontextlost', (event) => event.preventDefault())
  on(paper, 'webglcontextrestored', build)
  onDusk(() => playing || draw(), off.signal)

  const sizes = new ResizeObserver(() => {
    build()
    draw()
  })
  sizes.observe(room)
  sizes.observe(stage.parentElement!)
  const inside = new IntersectionObserver(([{ isIntersecting }]) => {
    shown = isIntersecting
    live()
  })
  inside.observe(stage)

  return {
    play(on: boolean) {
      playing = on
      // Someone who asked for less motion gets it at a moment with much to see.
      if (!on && !now.time) {
        Object.assign(runs[0], { stop: ends[0].stop, phase: 'wait', past: 0 })
        Object.assign(now, { time: 9, turn: -ends[0].at[0] })
      }
      live()
      if (!on && size.w) draw()
    },
    stop() {
      cancelAnimationFrame(frame)
      off.abort()
      sizes.disconnect()
      inside.disconnect()
    },
  }
}

/** A globe of commits, with the workflows of the demo around it. The text is the
 *  big work, and all four run all the time, however one turns it. */
export function Scene({ commits, flows }: { commits: string; flows: Flow[] }) {
  const room = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof globe>>(null)
  // Someone who asked for less motion gets it standing still.
  const calm = useSyncExternalStore(hear, asked, () => false)

  useEffect(() => {
    scene.current = globe(stage.current!, room.current!, commits, flows)
    return scene.current.stop
  }, [commits, flows])
  useEffect(() => scene.current!.play(!calm), [calm])

  return (
    <>
      <div ref={room} className={s.room} />
      <div ref={stage} className={s.stage}>
        <canvas className={s.ground} aria-hidden="true" />
        <canvas role="img" aria-label="A globe of commits with four workflows around it. Each one runs from step to step, and at its end it waits for you to approve." />
        <div className={s.hand} />
        {flows.map((_, i) => (
          <button key={i} type="button" className={s.approve}>
            <Icon name="check" />
            Approve
          </button>
        ))}
      </div>
    </>
  )
}
