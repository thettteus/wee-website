'use client'

import { useEffect, useRef } from 'react'
import { dusk, inked, onDusk } from '@/lib/theme'

/** The outlines of Funnel Display at 600, in its own units, and the way a hand writes each letter. */
const W = {
  shape: 'M211 0 18 -600H171L297 -185H302L450 -600H593L741 -185H746L872 -600H1023L831 0H671L523 -407H519L371 0Z',
  way: 'M80 -640 292 -40 521 -560 751 -40 965 -640',
  seconds: 1.7,
}
const E = {
  shape:
    'M353 12Q257 12 185 -26Q114 -65 76 -136Q37 -206 37 -302Q37 -398 75 -467Q113 -537 183 -574Q253 -612 347 -612Q439 -612 505 -576Q571 -541 607 -475Q643 -408 643 -317V-265H180Q189 -189 233 -148Q278 -108 352 -108Q407 -108 442 -128Q476 -149 490 -190H640Q619 -95 543 -41Q468 12 353 12ZM184 -366H500Q492 -428 452 -460Q413 -493 347 -493Q282 -493 240 -460Q198 -427 184 -366Z',
  way: 'M40 -315H575C575 -475 480 -555 345 -555C205 -555 110 -465 110 -302C110 -135 205 -46 353 -46C470 -46 550 -90 585 -230',
  seconds: 1.3,
}
const letters = [
  { ...W, at: -18 },
  { ...E, at: 951 },
  { ...E, at: 1559 },
]
const WIDE = 2202
const TALL = 624
/** The word stays, goes out, and is written again. */
const STAY = 3
const FADE = 1.4
/** For each theme: the messages, the hashes, and what is lit. */
const INKS = [
  ['rgb(24 25 22 / 0.46)', 'rgb(10 107 92 / 0.55)', '#769300'],
  ['rgb(241 241 233 / 0.42)', 'rgb(143 189 176 / 0.5)', '#edfa65'],
]

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** The word made of the commits of the globe. A run goes through it, letter by
 *  letter, and what it passed stays lit. The pointer has a light of its own. */
export function Wordmark({ commits, className }: { commits: string; className: string }) {
  const paper = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = paper.current!
    const sheet = () => document.createElement('canvas').getContext('2d')!
    // The text as it is and as it is lit, in both themes, and how lit each place is: that one is small, so its edges are soft.
    const [pen, light, lit] = [canvas.getContext('2d')!, sheet(), sheet()]
    const sheets = INKS.map((inks) => ({ inks, dim: sheet(), lime: sheet() }))
    const ways = letters.map(({ way }) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', way)
      return { line: new Path2D(way), long: path.getTotalLength() }
    })
    const total = letters.reduce((sum, { seconds }) => sum + seconds, 0)
    const text = `${commits}  ${commits}`
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const hand = { x: 0, y: 0, strong: 0, over: false, goal: [0, 0] }
    let size = { w: 0, h: 0 }
    let time = 0
    let last = 0
    let frame = 0

    function build() {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const dpr = Math.min(devicePixelRatio, 2)
      size = { w, h }
      const small = Math.max(4.6, w / 144)
      for (const { canvas: one } of [pen, lit, ...sheets.flatMap(({ dim, lime }) => [dim, lime])]) Object.assign(one, { width: w * dpr, height: h * dpr })
      Object.assign(light.canvas, { width: w / 6, height: h / 6 })
      for (const [ink, words, hashes] of sheets.flatMap(({ inks: [words, hashes, lit], dim, lime }) => [[dim, words, hashes], [lime, lit]] as const)) {
        ink.scale((w / WIDE) * dpr, (w / WIDE) * dpr)
        ink.translate(0, 612)
        const word = new Path2D()
        for (const { shape, at } of letters) word.addPath(new Path2D(shape), new DOMMatrix([1, 0, 0, 1, at, 0]))
        ink.clip(word)
        ink.setTransform(dpr, 0, 0, dpr, 0, 0)
        ink.font = `500 ${small}px ${getComputedStyle(canvas).fontFamily}`
        ink.textBaseline = 'middle'
        const many = Math.ceil(w / ink.measureText('0').width) + 1
        for (let row = 0; row * small * 1.2 < h; row++) {
          const from = (row * 223) % commits.length
          const line = text.slice(from, from + many)
          const y = (row + 0.5) * small * 1.2
          if (!hashes) {
            ink.fillStyle = words
            ink.fillText(line, 0, y)
            continue
          }
          ink.fillStyle = words
          ink.fillText(line.replace(/\b[0-9a-f]{7}\b/g, ' '.repeat(7)), 0, y)
          ink.fillStyle = hashes
          ink.fillText(line.replace(/\b[0-9a-f]{7}\b|\S/g, (found) => (found[1] ? found : ' ')), 0, y)
        }
      }
    }

    function draw() {
      // A window can have almost no width for a moment, and an empty canvas cannot be drawn.
      if (!light.canvas.width || !light.canvas.height) return
      const { w, h } = size
      const k = w / WIDE / 6
      const now = still ? total : time % (total + STAY + FADE + 0.6)
      light.setTransform(1, 0, 0, 1, 0, 0)
      light.clearRect(0, 0, w, h)
      light.lineCap = light.lineJoin = 'round'
      light.lineWidth = 230
      light.globalAlpha = 1 - smooth(total + STAY, total + STAY + FADE, now)
      let start = 0
      letters.forEach(({ at, seconds }, i) => {
        const gone = smooth(start, start + seconds, now)
        start += seconds * 0.92
        if (!gone) return
        light.setTransform(k, 0, 0, k, at * k, 612 * k)
        light.setLineDash([gone * ways[i].long, 1e5])
        light.stroke(ways[i].line)
      })
      if (hand.strong > 0.01) {
        light.setTransform(1 / 6, 0, 0, 1 / 6, 0, 0)
        const r = h * 0.55
        const glow = light.createRadialGradient(hand.x, hand.y, 0, hand.x, hand.y, r)
        glow.addColorStop(0, '#000')
        glow.addColorStop(1, 'rgb(0 0 0 / 0)')
        light.globalAlpha = hand.strong
        light.fillStyle = glow
        light.fillRect(hand.x - r, hand.y - r, 2 * r, 2 * r)
      }
      pen.clearRect(0, 0, canvas.width, canvas.height)
      // While the theme changes, one of the two goes and the other comes.
      const dark = inked(dusk())
      sheets.forEach(({ dim, lime }, theme) => {
        pen.globalAlpha = theme ? dark : 1 - dark
        if (!pen.globalAlpha) return
        lit.globalCompositeOperation = 'copy'
        lit.drawImage(light.canvas, 0, 0, lit.canvas.width, lit.canvas.height)
        lit.globalCompositeOperation = 'source-in'
        lit.drawImage(lime.canvas, 0, 0)
        pen.drawImage(dim.canvas, 0, 0)
        pen.drawImage(lit.canvas, 0, 0)
      })
    }

    const loop = (at: number) => {
      const seconds = Math.min(0.05, (at - last) / 1000)
      last = at
      time += seconds
      const part = 1 - Math.exp(-5 * seconds)
      hand.strong += (+hand.over - hand.strong) * part
      hand.x += (hand.goal[0] - hand.x) * part
      hand.y += (hand.goal[1] - hand.y) * part
      draw()
      frame = requestAnimationFrame(loop)
    }

    const off = new AbortController()
    canvas.addEventListener(
      'pointermove',
      ({ offsetX, offsetY }) => {
        hand.goal = [offsetX, offsetY]
        // It begins where the pointer is.
        if (hand.strong < 0.02) Object.assign(hand, { x: offsetX, y: offsetY })
        hand.over = true
      },
      { signal: off.signal },
    )
    if (still) onDusk(draw, off.signal)
    canvas.addEventListener('pointerleave', () => (hand.over = false), { signal: off.signal })
    const sizes = new ResizeObserver(() => {
      build()
      draw()
    })
    sizes.observe(canvas)
    const inside = new IntersectionObserver(([{ isIntersecting }]) => {
      cancelAnimationFrame(frame)
      if (still || !isIntersecting) return
      last = performance.now()
      frame = requestAnimationFrame(loop)
    })
    inside.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      off.abort()
      sizes.disconnect()
      inside.disconnect()
    }
  }, [commits])

  return <canvas ref={paper} className={className} aria-hidden="true" />
}
