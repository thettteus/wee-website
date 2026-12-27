import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from 'react'

const less = '(prefers-reduced-motion: reduce)'
function listen(tell: () => void) {
  const media = matchMedia(less)
  media.addEventListener('change', tell)
  return () => media.removeEventListener('change', tell)
}

/** Whether nothing moves by itself: for who asked for less motion, and in the page as it is before its JavaScript. */
export const useStill = () => useSyncExternalStore(listen, () => matchMedia(less).matches, () => true)

/** How long the visitor is on a thing after the pointer moved over it. */
const QUIET = 5000

/** Lets a thing change by itself while it is in the middle of the window. `turn` makes the next change and says how
 *  many ms come before the one after it. It is told when the visitor is on the thing, so that it can wait. The first
 *  one comes `first` ms after the thing does. Returns what makes the next one come so many ms from now, for when the
 *  visitor chose something. */
export function useTurns(thing: RefObject<HTMLElement | null>, turn: (busy: boolean) => number, on = true, first = 700) {
  const next = useEffectEvent(turn)
  const still = useStill()
  const again = useRef((_: number) => {})

  useEffect(() => {
    if (!on || still) return
    const part = thing.current!
    const section = part.closest('section')!
    let timer = 0
    let wait = first
    let shown = false
    let used = -QUIET
    const start = (ms: number) => {
      wait = ms
      clearTimeout(timer)
      if (shown) timer = window.setTimeout(go, ms)
    }
    const go = () => start(next(performance.now() - used < QUIET || section.querySelector(':focus-visible') !== null))
    const watch = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        shown = isIntersecting
        start(first)
      },
      { rootMargin: '-30% 0px' },
    )
    // The page that scrolls under a pointer at rest is not the visitor pointing at something.
    const use = ({ movementX, movementY }: PointerEvent) => {
      if (movementX || movementY) used = performance.now()
    }
    const leave = () => {
      used = -QUIET
      start(wait)
    }
    again.current = start
    watch.observe(part)
    part.addEventListener('pointermove', use)
    part.addEventListener('pointerleave', leave)
    return () => {
      clearTimeout(timer)
      again.current = () => {}
      watch.disconnect()
      part.removeEventListener('pointermove', use)
      part.removeEventListener('pointerleave', leave)
    }
  }, [thing, on, first, still])

  return (ms: number) => again.current(ms)
}

/** One of several, each in its turn. The one that the visitor picks gets a whole turn, and it goes on from there. */
export function useTour(thing: RefObject<HTMLElement | null>, count: number, ms: number, first?: number) {
  const [at, setAt] = useState(0)
  const turn = (busy: boolean) => {
    if (!busy) setAt((at + 1) % count)
    return ms
  }
  const again = useTurns(thing, turn, true, first)
  const pick = (one: number) => {
    setAt(one)
    again(ms)
  }
  return [at, pick] as const
}

/** How much of its turn a choice has had, from 0 to 1. It fills up, so that nobody is surprised when it changes. */
export const passed = (part: number) => ({ '--passed': `${part * 100}%` }) as CSSProperties
